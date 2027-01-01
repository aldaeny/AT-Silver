-- Custom design requests submitted from the storefront.
create table if not exists public.custom_requests (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check (char_length(trim(customer_name)) between 2 and 80),
  phone text not null check (phone ~ '^07[0-9]{9}$'),
  description text not null check (char_length(trim(description)) between 10 and 1500),
  budget_iqd bigint check (budget_iqd is null or (budget_iqd between 0 and 100000000)),
  image_url text check (image_url is null or (char_length(image_url) <= 600 and image_url ~* '^https://')),
  status text not null default 'new' check (status in ('new', 'contacted', 'done')),
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists custom_requests_created_at on public.custom_requests(created_at desc);

alter table public.custom_requests enable row level security;
revoke all on table public.custom_requests from anon, authenticated;
grant insert on table public.custom_requests to anon, authenticated;
grant select, update, delete on table public.custom_requests to authenticated;

drop policy if exists "visitors create custom requests" on public.custom_requests;
create policy "visitors create custom requests" on public.custom_requests
  for insert to anon, authenticated
  with check (status = 'new' and admin_note is null);

drop policy if exists "admins read custom requests" on public.custom_requests;
create policy "admins read custom requests" on public.custom_requests
  for select to authenticated using(public.is_store_admin());

drop policy if exists "admins update custom requests" on public.custom_requests;
create policy "admins update custom requests" on public.custom_requests
  for update to authenticated using(public.is_store_admin()) with check(public.is_store_admin());

drop policy if exists "admins delete custom requests" on public.custom_requests;
create policy "admins delete custom requests" on public.custom_requests
  for delete to authenticated using(public.is_store_admin());

-- Reference images attached to custom design requests.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('custom-requests','custom-requests',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;
drop policy if exists "public read custom request images" on storage.objects;
create policy "public read custom request images" on storage.objects for select using(bucket_id='custom-requests');
drop policy if exists "visitors upload custom request images" on storage.objects;
create policy "visitors upload custom request images" on storage.objects for insert to anon, authenticated with check(bucket_id='custom-requests');

notify pgrst, 'reload schema';
