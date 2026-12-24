-- Prepared forward migration (NOT yet applied to production).
-- Server-side rate limits for public coupon validation and order tracking RPCs.
-- Requires 202612270000_rate_limits_and_inventory.sql.

create or replace function public.check_coupon(p_code text, p_subtotal bigint, p_phone text default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_coupon public.coupons%rowtype; v_discount bigint; v_phone text;
begin
  if length(trim(coalesce(p_code,'')))<1 then return jsonb_build_object('valid',false,'message','أدخلي كود الخصم'); end if;
  v_phone:=regexp_replace(coalesce(p_phone,''),'\D','','g');
  perform public.enforce_rate_limit('check_coupon', coalesce(nullif(v_phone,''), 'no_phone'), 60, 300);
  if coalesce(p_subtotal,0)<=0 then return jsonb_build_object('valid',false,'message','سلة التسوق فارغة'); end if;
  select * into v_coupon from public.coupons where upper(trim(code))=upper(trim(p_code));
  if not found then return jsonb_build_object('valid',false,'message','كود الخصم غير صالح'); end if;
  if not v_coupon.is_active then return jsonb_build_object('valid',false,'message','كود الخصم غير مفعّل'); end if;
  if v_coupon.expires_at is not null and v_coupon.expires_at<=now() then return jsonb_build_object('valid',false,'message','انتهت صلاحية كود الخصم'); end if;
  if v_coupon.starts_at is not null and v_coupon.starts_at>now() then return jsonb_build_object('valid',false,'message','لم يبدأ استخدام كود الخصم بعد'); end if;
  if v_coupon.usage_limit is not null and v_coupon.used_count>=v_coupon.usage_limit then return jsonb_build_object('valid',false,'message','تجاوز كود الخصم حد الاستخدام'); end if;
  if coalesce(v_coupon.min_order_iqd,0)>0 and p_subtotal<v_coupon.min_order_iqd then
    return jsonb_build_object('valid',false,'message','الحد الأدنى لاستخدام كود الخصم هو '||to_char(v_coupon.min_order_iqd,'FM999,999,999,999')||' د.ع');
  end if;
  if (case when v_coupon.once_per_customer then 1 else coalesce(v_coupon.per_customer_limit,0) end) > 0 then
    if v_phone !~ '^07[0-9]{9}$' then
      return jsonb_build_object('valid',false,'message','أدخلي رقم هاتف عراقي صحيح للتحقق من كود الخصم');
    end if;
    if (
      select count(*) from public.orders
      where phone = v_phone
        and upper(trim(coalesce(coupon_code,''))) = upper(trim(v_coupon.code))
        and status not in ('cancelled','returned')
    ) >= (case when v_coupon.once_per_customer then 1 else coalesce(v_coupon.per_customer_limit,0) end) then
      return jsonb_build_object('valid',false,'message','تجاوزتِ حد استخدام هذا الكود');
    end if;
  end if;
  if v_coupon.discount_type='percent' then
    v_discount:=least(p_subtotal,round(p_subtotal*v_coupon.discount_value/100)::bigint);
  else
    v_discount:=least(p_subtotal,round(v_coupon.discount_value)::bigint);
  end if;
  if v_coupon.max_discount_iqd is not null then
    v_discount:=least(v_discount, v_coupon.max_discount_iqd);
  end if;
  return jsonb_build_object('valid',true,'coupon_code',upper(trim(v_coupon.code)),'discount_iqd',v_discount);
end $$;
revoke all on function public.check_coupon(text,bigint,text) from public;
grant execute on function public.check_coupon(text,bigint,text) to anon,authenticated;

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
    'items', v_items
  );
end $$;

revoke all on function public.track_order(text, text) from public;
grant execute on function public.track_order(text, text) to anon, authenticated;
