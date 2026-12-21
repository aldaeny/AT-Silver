-- Delivery fees per Iraqi governorate.
-- store_settings.delivery_fees becomes a map of governorate name to fee in IQD.
-- Existing per-governorate values are kept; the old "default" value is used as fallback.

alter table public.store_settings
  alter column delivery_fees set default '{
    "بغداد": 0,
    "البصرة": 0,
    "نينوى": 0,
    "أربيل": 0,
    "النجف": 0,
    "كربلاء": 0,
    "السليمانية": 0,
    "ذي قار": 0,
    "ديالى": 0,
    "الأنبار": 0,
    "بابل": 0,
    "كركوك": 0,
    "واسط": 0,
    "صلاح الدين": 0,
    "القادسية": 0,
    "ميسان": 0,
    "المثنى": 0,
    "دهوك": 0
  }'::jsonb;

with governorates(gov) as (
  values
    ('بغداد'), ('البصرة'), ('نينوى'), ('أربيل'), ('النجف'), ('كربلاء'),
    ('السليمانية'), ('ذي قار'), ('ديالى'), ('الأنبار'), ('بابل'), ('كركوك'),
    ('واسط'), ('صلاح الدين'), ('القادسية'), ('ميسان'), ('المثنى'), ('دهوك')
)
update public.store_settings s
set delivery_fees = (
  select jsonb_object_agg(
    g.gov,
    to_jsonb(
      case
        when coalesce(s.delivery_fees->>g.gov, '') ~ '^[0-9]{1,9}$'
          then (s.delivery_fees->>g.gov)::bigint
        when coalesce(s.delivery_fees->>'default', '') ~ '^[0-9]{1,9}$'
          then (s.delivery_fees->>'default')::bigint
        else 0::bigint
      end
    )
  )
  from governorates g
)
where s.id = 1;

drop function if exists public.place_order(text,text,text,text,text,text,jsonb,text);

create or replace function public.place_order(
  p_customer_name text, p_phone text, p_governorate text, p_city text, p_address text,
  p_notes text, p_items jsonb, p_coupon_code text default null
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_customer_id uuid; v_order_id uuid; v_order_number text;
  v_subtotal bigint:=0; v_delivery_fee bigint:=0; v_discount bigint:=0; v_total bigint;
  v_item jsonb; v_product public.products%rowtype; v_qty integer;
  v_coupon public.coupons%rowtype; v_coupon_code text;
begin
  if length(trim(coalesce(p_customer_name,'')))<3 or length(trim(coalesce(p_city,'')))<1 or length(trim(coalesce(p_address,'')))<8 then raise exception 'يرجى إدخال بيانات التوصيل كاملة'; end if;
  if p_phone !~ '^07[0-9]{9}$' then raise exception 'رقم الهاتف العراقي غير صحيح'; end if;
  if p_governorate not in ('بغداد','البصرة','نينوى','أربيل','النجف','كربلاء','السليمانية','ذي قار','ديالى','الأنبار','بابل','كركوك','واسط','صلاح الدين','القادسية','ميسان','المثنى','دهوك') then raise exception 'المحافظة غير معروفة'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>30 then raise exception 'سلة التسوق غير صالحة'; end if;
  select case
    when coalesce(delivery_fees->>p_governorate,'') ~ '^[0-9]{1,9}$'
      then (delivery_fees->>p_governorate)::bigint
    else null
  end into v_delivery_fee from public.store_settings where id=1;
  if v_delivery_fee is null then raise exception 'أجور التوصيل لهذه المحافظة غير محددة'; end if;
  if v_delivery_fee<0 or v_delivery_fee>1000000 then raise exception 'رسوم التوصيل غير صالحة'; end if;
  insert into public.customers(full_name,phone) values(trim(p_customer_name),p_phone)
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
  if nullif(trim(coalesce(p_coupon_code,'')),'') is not null then
    select * into v_coupon from public.coupons where upper(trim(code))=upper(trim(p_coupon_code)) for update;
    if not found then raise exception 'كود الخصم غير صالح'; end if;
    if v_coupon.expires_at is not null and v_coupon.expires_at<=now() then raise exception 'انتهت صلاحية كود الخصم'; end if;
    if v_coupon.usage_limit is not null and v_coupon.used_count>=v_coupon.usage_limit then raise exception 'تجاوز كود الخصم حد الاستخدام'; end if;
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
  insert into public.orders(order_number,customer_id,customer_name,phone,governorate,city,address,notes,subtotal_iqd,delivery_fee_iqd,discount_iqd,coupon_code,total_iqd,payment_method)
  values(v_order_number,v_customer_id,trim(p_customer_name),p_phone,p_governorate,trim(p_city),trim(p_address),nullif(trim(coalesce(p_notes,'')),''),v_subtotal,v_delivery_fee,v_discount,v_coupon_code,v_total,'cod') returning id into v_order_id;
  for v_item in select value from jsonb_array_elements(p_items) loop
    v_qty:=(v_item->>'quantity')::integer;
    select * into v_product from public.products where id=(v_item->>'product_id')::uuid for update;
    insert into public.order_items(order_id,product_id,product_name,sku,unit_price_iqd,quantity,line_total_iqd)
    values(v_order_id,v_product.id,v_product.name,v_product.sku,v_product.price_iqd,v_qty,v_product.price_iqd*v_qty);
    update public.products set stock_quantity=stock_quantity-v_qty,updated_at=now() where id=v_product.id;
  end loop;
  return jsonb_build_object('id',v_order_id,'order_number',v_order_number,'subtotal_iqd',v_subtotal,'discount_iqd',v_discount,'coupon_code',v_coupon_code,'delivery_fee_iqd',v_delivery_fee,'total_iqd',v_total);
end $$;
revoke all on function public.place_order(text,text,text,text,text,text,jsonb,text) from public;
grant execute on function public.place_order(text,text,text,text,text,text,jsonb,text) to anon,authenticated;
