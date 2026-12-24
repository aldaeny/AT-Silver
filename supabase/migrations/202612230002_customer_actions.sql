-- إعادة الطلب من سجل الطلبات: إرجاع معرّف المنتج مع عناصر الطلب.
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

-- تتبع الطلب يعيد عناصر الطلب أيضاً حتى تتمكن العميلة من إعادة الطلب.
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
  v_items jsonb;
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

-- إلغاء العميلة لطلبها قبل تأكيده: يتحقق من ملكية الطلب وحالته ثم يعيد الكميات عبر المشغّل الحالي.
create or replace function public.cancel_customer_order(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text;
  v_norm_email text;
  v_norm_profile text;
  v_order public.orders%rowtype;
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

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'الطلب غير موجود';
  end if;

  if not (
    public.normalize_phone(v_order.phone) = v_norm_email
    or (v_norm_profile is not null and public.normalize_phone(v_order.phone) = v_norm_profile)
  ) then
    raise exception 'هذا الطلب لا يخص حسابك';
  end if;

  if v_order.status <> 'new' then
    raise exception 'لا يمكن إلغاء الطلب بعد تأكيده';
  end if;

  update public.orders
  set status = 'cancelled'
  where id = v_order.id;

  return jsonb_build_object('ok', true, 'id', v_order.id, 'status', 'cancelled');
end $$;

revoke all on function public.cancel_customer_order(uuid) from public;
grant execute on function public.cancel_customer_order(uuid) to authenticated;
