-- خيار استخدام كود الخصم مرة واحدة لكل عميلة.
alter table public.coupons
  add column if not exists once_per_customer boolean not null default false;

-- تتيح للإدارة قراءة سلات التسوق المحفوظة لكل العميلات في نظرة عامة.
drop policy if exists "admins read customer carts" on public.customer_carts;
create policy "admins read customer carts" on public.customer_carts
  for select to authenticated
  using (public.is_store_admin());

drop function if exists public.place_order(text,text,text,text,text,text,jsonb,text,boolean,text);

create or replace function public.place_order(
  p_customer_name text, p_phone text, p_governorate text, p_city text, p_address text,
  p_notes text, p_items jsonb, p_coupon_code text default null,
  p_gift_wrap boolean default false, p_gift_message text default null
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_customer_id uuid; v_order_id uuid; v_order_number text;
  v_subtotal bigint:=0; v_delivery_fee bigint:=0; v_discount bigint:=0; v_total bigint;
  v_item jsonb; v_product public.products%rowtype; v_qty integer;
  v_coupon public.coupons%rowtype; v_coupon_code text;
  v_gift_wrap boolean:=false; v_gift_message text; v_free_shipping_threshold bigint:=0;
  v_customer_name text;
begin
  if length(trim(coalesce(p_customer_name,'')))<3 or length(trim(coalesce(p_city,'')))<1 or length(trim(coalesce(p_address,'')))<8 then raise exception 'يرجى إدخال بيانات التوصيل كاملة'; end if;
  if p_phone !~ '^07[0-9]{9}$' then raise exception 'رقم الهاتف العراقي غير صحيح'; end if;
  if p_governorate not in ('بغداد','البصرة','نينوى','أربيل','النجف','كربلاء','السليمانية','ذي قار','ديالى','الأنبار','بابل','كركوك','واسط','صلاح الدين','القادسية','ميسان','المثنى','دهوك') then raise exception 'المحافظة غير معروفة'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>30 then raise exception 'سلة التسوق غير صالحة'; end if;
  -- الاسم المحفوظ في ملف العميلة المسجلة يُستخدم للطلبات الجديدة.
  v_customer_name:=trim(p_customer_name);
  if auth.uid() is not null then
    select nullif(trim(name),'') into v_customer_name
    from public.profiles
    where id = auth.uid() and length(trim(name))>=3;
    v_customer_name:=coalesce(v_customer_name,trim(p_customer_name));
  end if;
  v_gift_wrap:=coalesce(p_gift_wrap,false);
  if v_gift_wrap then
    v_gift_message:=nullif(trim(coalesce(p_gift_message,'')),'');
  else
    v_gift_message:=null;
  end if;
  select case
    when coalesce(delivery_fees->>p_governorate,'') ~ '^[0-9]{1,9}$'
      then (delivery_fees->>p_governorate)::bigint
    else null
  end, coalesce(free_shipping_threshold,0)
  into v_delivery_fee, v_free_shipping_threshold
  from public.store_settings where id=1;
  if v_delivery_fee is null then raise exception 'أجور التوصيل لهذه المحافظة غير محددة'; end if;
  if v_delivery_fee<0 or v_delivery_fee>1000000 then raise exception 'رسوم التوصيل غير صالحة'; end if;
  if v_free_shipping_threshold<0 then raise exception 'حد الشحن المجاني غير صالح'; end if;
  insert into public.customers(full_name,phone) values(v_customer_name,p_phone)
  on conflict(phone) do update set full_name=excluded.full_name,updated_at=now() returning id into v_customer_id;
  for v_item in select value from jsonb_array_elements(p_items) loop
    if (v_item->>'quantity') !~ '^[0-9]+$' then raise exception 'كمية المنتج غير صالحة'; end if;
    v_qty:=(v_item->>'quantity')::integer;
    if v_qty<1 or v_qty>50 then raise exception 'كمية المنتج غير صالحة'; end if;
    select * into v_product from public.products where id=(v_item->>'product_id')::uuid and is_active=true for update;
    if not found then raise exception 'إحدى القطع لم تعد متاحة'; end if;
    if v_product.stock_quantity<v_qty then raise exception 'الكمية المتاحة من % غير كافية',v_product.name; end if;
    v_subtotal:=v_subtotal+(v_product.price_iqd*v_qty);
  end loop;
  if v_free_shipping_threshold>0 and v_subtotal>=v_free_shipping_threshold then
    v_delivery_fee:=0;
  end if;
  if nullif(trim(coalesce(p_coupon_code,'')),'') is not null then
    select * into v_coupon from public.coupons where upper(trim(code))=upper(trim(p_coupon_code)) for update;
    if not found then raise exception 'كود الخصم غير صالح'; end if;
    if not v_coupon.is_active then raise exception 'كود الخصم غير مفعّل'; end if;
    if v_coupon.expires_at is not null and v_coupon.expires_at<=now() then raise exception 'انتهت صلاحية كود الخصم'; end if;
    if v_coupon.usage_limit is not null and v_coupon.used_count>=v_coupon.usage_limit then raise exception 'تجاوز كود الخصم حد الاستخدام'; end if;
    if coalesce(v_coupon.min_order_iqd,0)>0 and v_subtotal<v_coupon.min_order_iqd then
      raise exception 'الحد الأدنى لاستخدام كود الخصم هو % د.ع', to_char(v_coupon.min_order_iqd,'FM999,999,999,999');
    end if;
    if v_coupon.once_per_customer and exists(
      select 1 from public.orders
      where phone = p_phone
        and upper(trim(coalesce(coupon_code,''))) = upper(trim(v_coupon.code))
        and status <> 'cancelled'
    ) then
      raise exception 'استخدمتِ هذا الكود في طلب سابق';
    end if;
    if v_coupon.discount_type='percent' then
      v_discount:=least(v_subtotal,round(v_subtotal*v_coupon.discount_value/100)::bigint);
    else
      v_discount:=least(v_subtotal,round(v_coupon.discount_value)::bigint);
    end if;
    v_coupon_code:=upper(trim(v_coupon.code));
    update public.coupons set used_count=used_count+1 where id=v_coupon.id;
  else
    v_coupon_code:=null;
  end if;
  v_total:=v_subtotal-v_discount+v_delivery_fee;
  v_order_number:='AT-'||to_char(now() at time zone 'UTC','YYYYMMDD')||'-'||lpad(nextval('public.order_number_seq')::text,6,'0');
  insert into public.orders(order_number,customer_id,customer_name,phone,governorate,city,address,notes,gift_wrap,gift_message,subtotal_iqd,delivery_fee_iqd,discount_iqd,coupon_code,total_iqd,payment_method)
  values(v_order_number,v_customer_id,v_customer_name,p_phone,p_governorate,trim(p_city),trim(p_address),nullif(trim(coalesce(p_notes,'')),''),v_gift_wrap,v_gift_message,v_subtotal,v_delivery_fee,v_discount,v_coupon_code,v_total,'cod') returning id into v_order_id;
  for v_item in select value from jsonb_array_elements(p_items) loop
    v_qty:=(v_item->>'quantity')::integer;
    select * into v_product from public.products where id=(v_item->>'product_id')::uuid for update;
    insert into public.order_items(order_id,product_id,product_name,sku,unit_price_iqd,quantity,line_total_iqd)
    values(v_order_id,v_product.id,v_product.name,v_product.sku,v_product.price_iqd,v_qty,v_product.price_iqd*v_qty);
    update public.products set stock_quantity=stock_quantity-v_qty,updated_at=now() where id=v_product.id;
  end loop;
  return jsonb_build_object('id',v_order_id,'order_number',v_order_number,'subtotal_iqd',v_subtotal,'discount_iqd',v_discount,'coupon_code',v_coupon_code,'delivery_fee_iqd',v_delivery_fee,'total_iqd',v_total,'gift_wrap',v_gift_wrap,'gift_message',v_gift_message);
end $$;

revoke all on function public.place_order(text,text,text,text,text,text,jsonb,text,boolean,text) from public;
grant execute on function public.place_order(text,text,text,text,text,text,jsonb,text,boolean,text) to anon,authenticated;

drop function if exists public.check_coupon(text,bigint);

create or replace function public.check_coupon(p_code text, p_subtotal bigint, p_phone text default null) returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare v_coupon public.coupons%rowtype; v_discount bigint; v_phone text;
begin
  if length(trim(coalesce(p_code,'')))<1 then return jsonb_build_object('valid',false,'message','أدخلي كود الخصم'); end if;
  if coalesce(p_subtotal,0)<=0 then return jsonb_build_object('valid',false,'message','سلة التسوق فارغة'); end if;
  select * into v_coupon from public.coupons where upper(trim(code))=upper(trim(p_code));
  if not found then return jsonb_build_object('valid',false,'message','كود الخصم غير صالح'); end if;
  if not v_coupon.is_active then return jsonb_build_object('valid',false,'message','كود الخصم غير مفعّل'); end if;
  if v_coupon.expires_at is not null and v_coupon.expires_at<=now() then return jsonb_build_object('valid',false,'message','انتهت صلاحية كود الخصم'); end if;
  if v_coupon.usage_limit is not null and v_coupon.used_count>=v_coupon.usage_limit then return jsonb_build_object('valid',false,'message','تجاوز كود الخصم حد الاستخدام'); end if;
  if coalesce(v_coupon.min_order_iqd,0)>0 and p_subtotal<v_coupon.min_order_iqd then
    return jsonb_build_object('valid',false,'message','الحد الأدنى لاستخدام كود الخصم هو '||to_char(v_coupon.min_order_iqd,'FM999,999,999,999')||' د.ع');
  end if;
  if v_coupon.once_per_customer then
    v_phone:=regexp_replace(coalesce(p_phone,''),'\D','','g');
    if v_phone !~ '^07[0-9]{9}$' then
      return jsonb_build_object('valid',false,'message','أدخلي رقم هاتف عراقي صحيح للتحقق من كود الخصم');
    end if;
    if exists(
      select 1 from public.orders
      where phone = v_phone
        and upper(trim(coalesce(coupon_code,''))) = upper(trim(v_coupon.code))
        and status <> 'cancelled'
    ) then
      return jsonb_build_object('valid',false,'message','استخدمتِ هذا الكود في طلب سابق');
    end if;
  end if;
  if v_coupon.discount_type='percent' then
    v_discount:=least(p_subtotal,round(p_subtotal*v_coupon.discount_value/100)::bigint);
  else
    v_discount:=least(p_subtotal,round(v_coupon.discount_value)::bigint);
  end if;
  return jsonb_build_object('valid',true,'coupon_code',upper(trim(v_coupon.code)),'discount_iqd',v_discount);
end $$;
revoke all on function public.check_coupon(text,bigint,text) from public;
grant execute on function public.check_coupon(text,bigint,text) to anon,authenticated;
