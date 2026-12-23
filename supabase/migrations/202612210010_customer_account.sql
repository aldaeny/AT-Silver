-- حساب العميلة: تسجيل الدخول برقم الهاتف وكلمة المرور عبر Supabase Auth.
-- يُنشئ الإدارة المستخدم في لوحة تحكم Supabase ببريد مشتق من الرقم:
--   <أرقام الهاتف>@customers.atsilver  (مثال: 9647801234567@customers.atsilver)
-- وتُقرأ طلبات العميلة بمطابقة رقم الهاتف المخزّن في الطلبات بعد تطبيعه.

create or replace function public.normalize_phone(value text)
returns text
language sql
immutable
as $$
  select case
    when v like '964%' then substr(v, 4)
    when v like '0%' then substr(v, 2)
    else v
  end
  from (select regexp_replace(coalesce(value, ''), '[^0-9]', '', 'g') as v) s;
$$;

create or replace function public.customer_orders()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text;
  v_norm text;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول أولًا';
  end if;

  v_email := lower(coalesce(auth.email(), ''));
  if v_email not like '%@customers.atsilver' then
    raise exception 'هذا الحساب ليس حساب عميلة';
  end if;

  v_norm := public.normalize_phone(v_email);
  if v_norm is null or v_norm = '' then
    return '[]'::jsonb;
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', o.id,
      'order_number', o.order_number,
      'status', o.status,
      'total_iqd', o.total_iqd,
      'created_at', o.created_at,
      'governorate', o.governorate,
      'customer_name', o.customer_name,
      'items', coalesce((
        select jsonb_agg(jsonb_build_object(
          'product_name', i.product_name,
          'quantity', i.quantity,
          'line_total_iqd', i.line_total_iqd
        ) order by i.product_name)
        from public.order_items i
        where i.order_id = o.id
      ), '[]'::jsonb)
    ) order by o.created_at desc)
    from public.orders o
    where public.normalize_phone(o.phone) = v_norm
  ), '[]'::jsonb);
end $$;

revoke all on function public.customer_orders() from public;
grant execute on function public.customer_orders() to anon, authenticated;
