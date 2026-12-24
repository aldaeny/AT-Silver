-- عناوين التوصيل المحفوظة في حساب العميلة.
create table if not exists public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) >= 3),
  phone text not null check (phone ~ '^07[0-9]{9}$'),
  governorate text not null,
  city text not null check (length(trim(city)) >= 1),
  address text not null check (length(trim(address)) >= 8),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists customer_addresses_user
  on public.customer_addresses(user_id, is_default desc, created_at desc);

alter table public.customer_addresses enable row level security;

drop policy if exists "customers manage own addresses" on public.customer_addresses;
create policy "customers manage own addresses" on public.customer_addresses
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update, delete on public.customer_addresses to authenticated;
