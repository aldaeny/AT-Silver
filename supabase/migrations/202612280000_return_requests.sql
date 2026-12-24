-- طلبات الاسترجاع أو الاستبدال التي ترسلها العميلة من صفحة حسابي.
create table if not exists public.return_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  order_number text not null,
  request_type text not null check (request_type in ('return', 'exchange')),
  items jsonb not null default '[]'::jsonb,
  reason text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists return_requests_user
  on public.return_requests(user_id, created_at desc);
create index if not exists return_requests_order
  on public.return_requests(order_number);

alter table public.return_requests enable row level security;

drop policy if exists "customers create own return requests" on public.return_requests;
create policy "customers create own return requests" on public.return_requests
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "customers read own return requests" on public.return_requests;
create policy "customers read own return requests" on public.return_requests
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "admins manage return requests" on public.return_requests;
create policy "admins manage return requests" on public.return_requests
  for all to authenticated
  using (public.is_store_admin())
  with check (public.is_store_admin());

grant select, insert, update on public.return_requests to authenticated;
revoke all on table public.return_requests from anon;

-- إغلاق تنفيذ log_admin_event عن الزوار توافقاً مع قصد الترحيل 202612260900.
revoke execute on function public.log_admin_event(text,text,text,jsonb) from anon;
