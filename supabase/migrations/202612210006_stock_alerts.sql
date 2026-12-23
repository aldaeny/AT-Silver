-- Back-in-stock notification requests saved from sold-out product pages.
-- Admin marks requests as sent manually; no messages are sent automatically.

create table if not exists public.stock_alerts (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  phone text not null check (phone ~ '^07[0-9]{9}$'),
  sent boolean not null default false,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists stock_alerts_created_at on public.stock_alerts(created_at desc);
create unique index if not exists stock_alerts_pending_unique
  on public.stock_alerts(product_id, phone) where sent = false;

alter table public.stock_alerts enable row level security;

drop policy if exists "public create stock alerts" on public.stock_alerts;
create policy "public create stock alerts" on public.stock_alerts
  for insert to anon,authenticated
  with check (sent = false and sent_at is null);

drop policy if exists "admins manage stock alerts" on public.stock_alerts;
create policy "admins manage stock alerts" on public.stock_alerts
  for all to authenticated
  using (public.is_store_admin())
  with check (public.is_store_admin());

grant insert on public.stock_alerts to anon,authenticated;
grant select,update,delete on public.stock_alerts to authenticated;
