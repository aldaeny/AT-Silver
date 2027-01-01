-- Guest carts: a visitor saves her cart with her phone number and continues later through a private token link.
create table if not exists public.guest_carts (
  id uuid primary key default gen_random_uuid(),
  token text unique not null,
  phone text not null,
  items jsonb not null default '[]'::jsonb,
  reminded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists guest_carts_updated_at on public.guest_carts(updated_at desc);
create index if not exists guest_carts_phone on public.guest_carts(phone);

alter table public.guest_carts enable row level security;
drop policy if exists "admins manage guest carts" on public.guest_carts;
create policy "admins manage guest carts" on public.guest_carts
  for all to authenticated using(public.is_store_admin()) with check(public.is_store_admin());
revoke all on table public.guest_carts from anon, authenticated;
grant select, insert, update, delete on public.guest_carts to authenticated;

create or replace function public.save_guest_cart(
  p_phone text,
  p_token text default null,
  p_items jsonb default '[]'::jsonb
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_phone text; v_token text; v_items jsonb;
begin
  v_phone := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if v_phone !~ '^07[0-9]{9}$' then raise exception 'رقم الهاتف العراقي غير صحيح'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 30 then
    raise exception 'سلة التسوق غير صالحة';
  end if;
  select coalesce(
    jsonb_agg(jsonb_build_object('product_id', value->>'product_id', 'quantity', (value->>'quantity')::integer)),
    '[]'::jsonb
  )
  into v_items
  from jsonb_array_elements(p_items)
  where (value->>'product_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and (value->>'quantity') ~ '^[0-9]{1,2}$'
    and (value->>'quantity')::integer between 1 and 50;
  if jsonb_array_length(v_items) < 1 then raise exception 'سلة التسوق غير صالحة'; end if;
  perform public.enforce_rate_limit('save_guest_cart', v_phone, 20, 600);
  if nullif(trim(coalesce(p_token, '')), '') is not null then
    update public.guest_carts
    set phone = v_phone, items = v_items, updated_at = now(), reminded_at = null
    where token = trim(p_token)
    returning token into v_token;
  end if;
  if v_token is null then
    v_token := replace(gen_random_uuid()::text, '-', '') || substr(md5(random()::text), 1, 6);
    insert into public.guest_carts(token, phone, items) values (v_token, v_phone, v_items);
  end if;
  return jsonb_build_object('token', v_token);
end $$;

revoke all on function public.save_guest_cart(text,text,jsonb) from public;
grant execute on function public.save_guest_cart(text,text,jsonb) to anon, authenticated;

create or replace function public.load_guest_cart(p_token text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_row public.guest_carts%rowtype;
begin
  if length(trim(coalesce(p_token, ''))) < 16 then return null; end if;
  perform public.enforce_rate_limit('load_guest_cart', left(trim(p_token), 64), 60, 300);
  select * into v_row from public.guest_carts where token = trim(p_token);
  if not found then return null; end if;
  return jsonb_build_object('items', v_row.items, 'updated_at', v_row.updated_at);
end $$;

revoke all on function public.load_guest_cart(text) from public;
grant execute on function public.load_guest_cart(text) to anon, authenticated;
