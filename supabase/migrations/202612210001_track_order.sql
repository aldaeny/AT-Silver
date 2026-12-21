-- Public order tracking. The customer proves the order with its number and phone.
-- Only the current status and the status history are returned; no customer or item data leaves the function.
create or replace function public.track_order(
  p_order_number text,
  p_phone text
) returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
  v_phone text;
  v_history jsonb;
begin
  if length(trim(coalesce(p_order_number, ''))) < 1 then
    raise exception 'رقم الطلب مطلوب';
  end if;
  v_phone := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if v_phone !~ '^07[0-9]{9}$' then
    raise exception 'رقم الهاتف العراقي غير صحيح';
  end if;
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
  return jsonb_build_object(
    'order_number', v_order.order_number,
    'status', v_order.status,
    'history', v_history
  );
end $$;

revoke all on function public.track_order(text, text) from public;
grant execute on function public.track_order(text, text) to anon, authenticated;
