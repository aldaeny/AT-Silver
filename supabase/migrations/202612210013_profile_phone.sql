-- تعديل رقم هاتف العميلة: رقم مُتحقق منه عبر رمز OTP يُحفظ في ملف العميلة،
-- مع منع تعديل الهاتف مباشرة من العميل إلا عبر دالتي التحقق،
-- ومطابقة طلباتها بالرقم الجديد والقديم معاً حتى لا تضيع سجلها.

alter table public.profiles
  add column if not exists phone text;

create unique index if not exists profiles_phone_unique
  on public.profiles(phone)
  where phone is not null and length(trim(phone)) > 0;

-- الهاتف لا يُعدّل إلا عبر تحقق OTP: قصر صلاحية التحديث على عمود الاسم.
revoke update on table public.profiles from authenticated;
grant update (name) on table public.profiles to authenticated;

create table if not exists public.phone_change_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  new_phone text not null check (new_phone ~ '^07[0-9]{9}$'),
  code text not null check (code ~ '^[0-9]{6}$'),
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  consumed boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists phone_change_requests_user
  on public.phone_change_requests(user_id, created_at desc);

alter table public.phone_change_requests enable row level security;
-- لا سياسات ولا صلاحيات مباشرة للعميل: الوصول عبر دالتي التحقق فقط (security definer).

create or replace function public.request_phone_change(p_new_phone text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_phone text;
  v_code text;
  v_current text;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول أولًا';
  end if;

  v_phone := regexp_replace(coalesce(p_new_phone, ''), '\D', '', 'g');
  if v_phone !~ '^07[0-9]{9}$' then
    raise exception 'أدخلي رقم هاتف عراقي صحيح يبدأ بـ 07';
  end if;

  select nullif(trim(phone), '') into v_current
  from public.profiles where id = auth.uid();
  if v_current is not null and public.normalize_phone(v_current) = public.normalize_phone(v_phone) then
    raise exception 'هذا هو رقمك الحالي';
  end if;

  if exists (
    select 1 from public.profiles
    where id <> auth.uid()
      and phone is not null
      and public.normalize_phone(phone) = public.normalize_phone(v_phone)
  ) then
    raise exception 'رقم الهاتف مرتبط بحساب آخر';
  end if;

  if exists (
    select 1 from public.phone_change_requests
    where user_id = auth.uid() and consumed = false and created_at > now() - interval '60 seconds'
  ) then
    raise exception 'انتظري دقيقة قبل طلب رمز جديد';
  end if;

  update public.phone_change_requests
  set consumed = true
  where user_id = auth.uid() and consumed = false;

  v_code := lpad((floor(random() * 1000000))::int::text, 6, '0');

  insert into public.phone_change_requests (user_id, new_phone, code)
  values (auth.uid(), v_phone, v_code);

  return jsonb_build_object('sent', true, 'code', v_code, 'expires_in_seconds', 600);
end $$;

create or replace function public.verify_phone_change(p_new_phone text, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_phone text;
  v_request public.phone_change_requests%rowtype;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول أولًا';
  end if;

  v_phone := regexp_replace(coalesce(p_new_phone, ''), '\D', '', 'g');
  if v_phone !~ '^07[0-9]{9}$' then
    raise exception 'رقم الهاتف العراقي غير صحيح';
  end if;

  select * into v_request
  from public.phone_change_requests
  where user_id = auth.uid()
    and new_phone = v_phone
    and code = lpad(coalesce(p_code, ''), 6, '0')
    and consumed = false
    and expires_at > now()
  order by created_at desc
  limit 1;

  if not found then
    raise exception 'رمز التحقق غير صحيح أو منتهي الصلاحية';
  end if;

  if exists (
    select 1 from public.profiles
    where id <> auth.uid()
      and phone is not null
      and public.normalize_phone(phone) = public.normalize_phone(v_phone)
  ) then
    raise exception 'رقم الهاتف مرتبط بحساب آخر';
  end if;

  update public.phone_change_requests
  set consumed = true
  where id = v_request.id;

  update public.profiles
  set phone = v_phone
  where id = auth.uid();

  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.request_phone_change(text) from public;
grant execute on function public.request_phone_change(text) to anon, authenticated;
revoke all on function public.verify_phone_change(text, text) from public;
grant execute on function public.verify_phone_change(text, text) to anon, authenticated;

-- مطابقة طلبات العميلة بالرقم الجديد (من ملفها) والقديم (المشتق من البريد) معاً.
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
