-- Extend track_order so the customer receipt can be printed from tracking and order success.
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
        'quantity', i.quantity,
        'variant_label', i.variant_label,
        'unit_price_iqd', i.unit_price_iqd,
        'line_total_iqd', i.line_total_iqd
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
    'created_at', v_order.created_at,
    'customer_name', v_order.customer_name,
    'phone', v_order.phone,
    'governorate', v_order.governorate,
    'city', v_order.city,
    'address', v_order.address,
    'subtotal_iqd', v_order.subtotal_iqd,
    'discount_iqd', v_order.discount_iqd,
    'coupon_code', v_order.coupon_code,
    'delivery_fee_iqd', v_order.delivery_fee_iqd,
    'total_iqd', v_order.total_iqd,
    'payment_method', v_order.payment_method,
    'payment_status', v_order.payment_status,
    'history', v_history,
    'items', v_items
  );
end $$;

revoke all on function public.track_order(text, text) from public;
grant execute on function public.track_order(text, text) to anon, authenticated;

notify pgrst, 'reload schema';
