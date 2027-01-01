-- Prepaid transfer option: payment method, payment status and receipt image.
alter table public.orders add column if not exists payment_status text not null default 'unpaid';
alter table public.orders add column if not exists payment_receipt_url text;
alter table public.orders add column if not exists paid_confirmed_at timestamptz;
alter table public.orders drop constraint if exists orders_payment_method_check;
alter table public.orders
  add constraint orders_payment_method_check check (payment_method in ('cod','transfer'));
alter table public.orders drop constraint if exists orders_payment_status_check;
alter table public.orders
  add constraint orders_payment_status_check check (payment_status in ('unpaid','pending_transfer','paid'));

alter table public.store_settings add column if not exists transfer_accounts text not null default '';

-- Receipt images uploaded by visitors before the order is created.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('payment-receipts','payment-receipts',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;
drop policy if exists "public read payment receipts" on storage.objects;
create policy "public read payment receipts" on storage.objects for select using(bucket_id='payment-receipts');
drop policy if exists "visitors upload payment receipts" on storage.objects;
create policy "visitors upload payment receipts" on storage.objects for insert to anon, authenticated with check(bucket_id='payment-receipts');

drop function if exists public.place_order(text,text,text,text,text,text,jsonb,text,boolean,text);

create or replace function public.place_order(
  p_customer_name text, p_phone text, p_governorate text, p_city text, p_address text,
  p_notes text, p_items jsonb, p_coupon_code text default null,
  p_gift_wrap boolean default false, p_gift_message text default null,
  p_payment_method text default 'cod', p_payment_receipt_url text default null
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_customer_id uuid; v_order_id uuid; v_order_number text;
  v_subtotal bigint:=0; v_delivery_fee bigint:=0; v_discount bigint:=0; v_total bigint;
  v_item jsonb; v_line record; v_product public.products%rowtype; v_qty integer;
  v_coupon public.coupons%rowtype; v_coupon_code text;
  v_gift_wrap boolean:=false; v_gift_message text; v_free_shipping_threshold bigint:=0;
  v_customer_name text;
  v_payment_method text; v_payment_status text; v_payment_receipt text;
begin
  if length(trim(coalesce(p_customer_name,'')))<3 or length(trim(coalesce(p_city,'')))<1 or length(trim(coalesce(p_address,'')))<8 then raise exception 'يرجى إدخال بيانات التوصيل كاملة'; end if;
  if p_phone !~ '^07[0-9]{9}$' then raise exception 'رقم الهاتف العراقي غير صحيح'; end if;
  if p_governorate not in ('بغداد','البصرة','نينوى','أربيل','النجف','كربلاء','السليمانية','ذي قار','ديالى','الأنبار','بابل','كركوك','واسط','صلاح الدين','القادسية','ميسان','المثنى','دهوك') then raise exception 'المحافظة غير معروفة'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>30 then raise exception 'سلة التسوق غير صالحة'; end if;
  v_payment_method:=lower(trim(coalesce(p_payment_method,'cod')));
  if v_payment_method not in ('cod','transfer') then raise exception 'طريقة الدفع غير معروفة'; end if;
  if v_payment_method='transfer' then
    v_payment_receipt:=nullif(trim(coalesce(p_payment_receipt_url,'')),'');
    if v_payment_receipt is null or v_payment_receipt !~* '^https://' or length(v_payment_receipt)>600 then
      raise exception 'أرفقي صورة إيصال التحويل';
    end if;
    v_payment_status:='pending_transfer';
  else
    v_payment_receipt:=null;
    v_payment_status:='unpaid';
  end if;
  perform public.enforce_rate_limit('place_order', p_phone, 10, 600);
  -- Validate every line before any write.
  for v_item in select value from jsonb_array_elements(p_items) loop
    if (v_item->>'product_id') is null or (v_item->>'product_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'إحدى القطع غير صالحة';
    end if;
    if (v_item->>'quantity') !~ '^[0-9]+$' then raise exception 'كمية المنتج غير صالحة'; end if;
    v_qty:=(v_item->>'quantity')::integer;
    if v_qty<1 or v_qty>50 then raise exception 'كمية المنتج غير صالحة'; end if;
  end loop;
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
  -- Validate aggregated quantities per product and lock rows in deterministic order.
  for v_line in
    select (value->>'product_id')::uuid as product_id,
           sum((value->>'quantity')::integer)::integer as qty
    from jsonb_array_elements(p_items)
    group by 1
    order by 1
  loop
    select * into v_product from public.products where id=v_line.product_id and is_active=true for update;
    if not found then raise exception 'إحدى القطع لم تعد متاحة'; end if;
    if v_product.stock_quantity<v_line.qty then raise exception 'الكمية المتاحة من % غير كافية',v_product.name; end if;
    v_subtotal:=v_subtotal+(v_product.price_iqd*v_line.qty);
  end loop;
  if v_free_shipping_threshold>0 and v_subtotal>=v_free_shipping_threshold then
    v_delivery_fee:=0;
  end if;
  if nullif(trim(coalesce(p_coupon_code,'')),'') is not null then
    select * into v_coupon from public.coupons where upper(trim(code))=upper(trim(p_coupon_code)) for update;
    if not found then raise exception 'كود الخصم غير صالح'; end if;
    if not v_coupon.is_active then raise exception 'كود الخصم غير مفعّل'; end if;
    if v_coupon.expires_at is not null and v_coupon.expires_at<=now() then raise exception 'انتهت صلاحية كود الخصم'; end if;
    if v_coupon.starts_at is not null and v_coupon.starts_at>now() then raise exception 'لم يبدأ استخدام كود الخصم بعد'; end if;
    if v_coupon.usage_limit is not null and v_coupon.used_count>=v_coupon.usage_limit then raise exception 'تجاوز كود الخصم حد الاستخدام'; end if;
    if coalesce(v_coupon.min_order_iqd,0)>0 and v_subtotal<v_coupon.min_order_iqd then
      raise exception 'الحد الأدنى لاستخدام كود الخصم هو % د.ع', to_char(v_coupon.min_order_iqd,'FM999,999,999,999');
    end if;
    if (case when v_coupon.once_per_customer then 1 else coalesce(v_coupon.per_customer_limit,0) end) > 0
      and (
        select count(*) from public.orders
        where phone = p_phone
          and upper(trim(coalesce(coupon_code,''))) = upper(trim(v_coupon.code))
          and status not in ('cancelled','returned')
      ) >= (case when v_coupon.once_per_customer then 1 else coalesce(v_coupon.per_customer_limit,0) end) then
      raise exception 'تجاوزتِ حد استخدام هذا الكود';
    end if;
    if v_coupon.first_order_only and exists (
      select 1 from public.orders
      where phone = p_phone
        and status <> 'cancelled'
    ) then
      raise exception 'هذا الكود مخصص للطلب الأول فقط';
    end if;
    if v_coupon.discount_type='percent' then
      v_discount:=least(v_subtotal,round(v_subtotal*v_coupon.discount_value/100)::bigint);
    else
      v_discount:=least(v_subtotal,round(v_coupon.discount_value)::bigint);
    end if;
    if v_coupon.max_discount_iqd is not null then
      v_discount:=least(v_discount, v_coupon.max_discount_iqd);
    end if;
    v_coupon_code:=upper(trim(v_coupon.code));
    update public.coupons set used_count=used_count+1 where id=v_coupon.id;
  else
    v_coupon_code:=null;
  end if;
  v_total:=v_subtotal-v_discount+v_delivery_fee;
  v_order_number:='AT-'||to_char(now() at time zone 'UTC','YYYYMMDD')||'-'||lpad(nextval('public.order_number_seq')::text,6,'0');
  insert into public.orders(order_number,customer_id,customer_name,phone,governorate,city,address,notes,gift_wrap,gift_message,subtotal_iqd,delivery_fee_iqd,discount_iqd,coupon_code,total_iqd,payment_method,payment_status,payment_receipt_url)
  values(v_order_number,v_customer_id,v_customer_name,p_phone,p_governorate,trim(p_city),trim(p_address),nullif(trim(coalesce(p_notes,'')),''),v_gift_wrap,v_gift_message,v_subtotal,v_delivery_fee,v_discount,v_coupon_code,v_total,v_payment_method,v_payment_status,v_payment_receipt) returning id into v_order_id;
  perform set_config('app.inventory_reason', 'order:'||v_order_number, true);
  for v_line in
    select (value->>'product_id')::uuid as product_id,
           sum((value->>'quantity')::integer)::integer as qty
    from jsonb_array_elements(p_items)
    group by 1
    order by 1
  loop
    select * into v_product from public.products where id=v_line.product_id for update;
    insert into public.order_items(order_id,product_id,product_name,sku,unit_price_iqd,quantity,line_total_iqd)
    values(v_order_id,v_product.id,v_product.name,v_product.sku,v_product.price_iqd,v_line.qty,v_product.price_iqd*v_line.qty);
    update public.products set stock_quantity=stock_quantity-v_line.qty,updated_at=now() where id=v_product.id;
  end loop;
  return jsonb_build_object('id',v_order_id,'order_number',v_order_number,'subtotal_iqd',v_subtotal,'discount_iqd',v_discount,'coupon_code',v_coupon_code,'delivery_fee_iqd',v_delivery_fee,'total_iqd',v_total,'gift_wrap',v_gift_wrap,'gift_message',v_gift_message,'payment_method',v_payment_method,'payment_status',v_payment_status);
end $$;

revoke all on function public.place_order(text,text,text,text,text,text,jsonb,text,boolean,text,text,text) from public;
grant execute on function public.place_order(text,text,text,text,text,text,jsonb,text,boolean,text,text,text) to anon,authenticated;

create or replace function public.track_order(
  p_order_number text,
  p_phone text
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
  v_phone text;
  v_history jsonb;
  v_items jsonb;
begin
  if length(trim(coalesce(p_order_number, ''))) < 1 then
    raise exception 'رقم الطلب مطلوب';
  end if;
  v_phone := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if v_phone !~ '^07[0-9]{9}$' then
    raise exception 'رقم الهاتف العراقي غير صحيح';
  end if;
  perform public.enforce_rate_limit('track_order', upper(trim(p_order_number)), 20, 300);
  select * into v_order
  from public.orders
  where order_number = upper(trim(p_order_number))
    and phone = v_phone;
  if not found then
    raise exception 'لم نعثر على طلب بهذه البيانات';
  end if;
  select coalesce(
    jsonb_agg(
      jsonb_build_object('status', h.new_status, 'changed_at', h.changed_at)
      order by h.changed_at
    ),
    '[]'::jsonb
  )
  into v_history
  from public.order_status_history h
  where h.order_id = v_order.id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'product_id', i.product_id,
        'product_name', i.product_name,
        'quantity', i.quantity
      ) order by i.product_name
    ),
    '[]'::jsonb
  )
  into v_items
  from public.order_items i
  where i.order_id = v_order.id;

  return jsonb_build_object(
    'order_number', v_order.order_number,
    'status', v_order.status,
    'history', v_history,
    'items', v_items,
    'payment_method', v_order.payment_method,
    'payment_status', v_order.payment_status
  );
end $$;

revoke all on function public.track_order(text, text) from public;
grant execute on function public.track_order(text, text) to anon, authenticated;

create or replace function public.customer_orders()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text;
  v_norm_email text;
  v_norm_profile text;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول أولًا';
  end if;

  v_email := lower(coalesce(auth.email(), ''));
  if v_email not like '%@customers.atsilver' then
    raise exception 'هذا الحساب ليس حساب عميلة';
  end if;

  v_norm_email := public.normalize_phone(v_email);

  select public.normalize_phone(nullif(trim(phone), ''))
  into v_norm_profile
  from public.profiles
  where id = auth.uid();

  if coalesce(v_norm_profile, '') = '' and coalesce(v_norm_email, '') = '' then
    return '[]'::jsonb;
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', o.id,
      'order_number', o.order_number,
      'status', o.status,
      'payment_method', o.payment_method,
      'payment_status', o.payment_status,
      'total_iqd', o.total_iqd,
      'created_at', o.created_at,
      'governorate', o.governorate,
      'customer_name', o.customer_name,
      'items', coalesce((
        select jsonb_agg(jsonb_build_object(
          'product_id', i.product_id,
          'product_name', i.product_name,
          'quantity', i.quantity,
          'line_total_iqd', i.line_total_iqd
        ) order by i.product_name)
        from public.order_items i
        where i.order_id = o.id
      ), '[]'::jsonb)
    ) order by o.created_at desc)
    from public.orders o
    where public.normalize_phone(o.phone) in (v_norm_profile, v_norm_email)
       or (v_norm_profile is not null and public.normalize_phone(o.phone) = v_norm_profile)
  ), '[]'::jsonb);
end $$;

revoke all on function public.customer_orders() from public;
grant execute on function public.customer_orders() to anon, authenticated;
