-- Curated storefront collections and their ordered products.
create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  slug text not null unique,
  cover_image_url text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.collection_products (
  collection_id uuid not null references public.collections(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  sort_order integer not null default 0,
  primary key (collection_id, product_id)
);
create index if not exists collection_products_collection_idx on public.collection_products(collection_id, sort_order);

alter table public.collections enable row level security;
alter table public.collection_products enable row level security;

revoke all on table public.collections from anon, authenticated;
revoke all on table public.collection_products from anon, authenticated;
grant select on table public.collections to anon, authenticated;
grant select on table public.collection_products to anon, authenticated;
grant insert, update, delete on table public.collections to authenticated;
grant insert, update, delete on table public.collection_products to authenticated;

drop policy if exists "public reads active collections" on public.collections;
create policy "public reads active collections" on public.collections
  for select to anon, authenticated using(is_active = true);
drop policy if exists "admins manage collections" on public.collections;
create policy "admins manage collections" on public.collections
  for all to authenticated using(public.is_store_admin()) with check(public.is_store_admin());

drop policy if exists "public reads active collection products" on public.collection_products;
create policy "public reads active collection products" on public.collection_products
  for select to anon, authenticated
  using(exists (
    select 1 from public.collections c
    where c.id = collection_id and c.is_active = true
  ));
drop policy if exists "admins manage collection products" on public.collection_products;
create policy "admins manage collection products" on public.collection_products
  for all to authenticated using(public.is_store_admin()) with check(public.is_store_admin());

notify pgrst, 'reload schema';
