-- Product variants: an independent stock (and optional price) per size / weight / colour option.
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  label text not null,
  price_iqd bigint check(price_iqd is null or price_iqd >= 0),
  stock_quantity integer not null default 0 check(stock_quantity >= 0),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists product_variants_product_id on public.product_variants(product_id);
create unique index if not exists product_variants_product_label on public.product_variants(product_id, label);

alter table public.product_variants enable row level security;
drop policy if exists "variants of active products readable" on public.product_variants;
create policy "variants of active products readable" on public.product_variants
  for select using(
    public.is_store_admin()
    or exists(select 1 from public.products p where p.id=product_id and p.is_active)
  );
drop policy if exists "admins manage product variants" on public.product_variants;
create policy "admins manage product variants" on public.product_variants
  for all to authenticated using(public.is_store_admin()) with check(public.is_store_admin());
revoke all on table public.product_variants from anon, authenticated;
grant select on public.product_variants to anon, authenticated;
grant insert, update, delete on public.product_variants to authenticated;

-- Backfill: each existing product becomes one variant holding its current size and stock.
insert into public.product_variants(product_id, label, stock_quantity)
select p.id, coalesce(nullif(trim(p.size), ''), 'افتراضي'), p.stock_quantity
from public.products p
where not exists (select 1 from public.product_variants v where v.product_id = p.id)
on conflict (product_id, label) do nothing;

-- Product stock mirrors the sum of its active variants.
create or replace function public.sync_product_stock_from_variants()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare v_product uuid; v_total integer;
begin
  if current_setting('app.skip_product_sync', true) = 'on' then return null; end if;
  v_product := coalesce(new.product_id, old.product_id);
  if v_product is null then return null; end if;
  select coalesce(sum(stock_quantity), 0)::integer into v_total
  from public.product_variants
  where product_id = v_product and is_active;
  perform set_config('app.inventory_reason', 'variants_sync', true);
  update public.products
  set stock_quantity = v_total, updated_at = now()
  where id = v_product and stock_quantity <> v_total;
  return null;
end $$;

drop trigger if exists product_variants_stock_sync on public.product_variants;
create trigger product_variants_stock_sync
  after insert or update or delete on public.product_variants
  for each row execute function public.sync_product_stock_from_variants();

-- Editing a product's stock directly still works when it has a single active variant.
create or replace function public.sync_single_variant_stock_from_product()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare v_variant public.product_variants%rowtype; v_count integer;
begin
  if new.stock_quantity is distinct from old.stock_quantity then
    select count(*) into v_count from public.product_variants where product_id = new.id and is_active;
    if v_count = 1 then
      select * into v_variant from public.product_variants where product_id = new.id and is_active;
      if v_variant.stock_quantity <> new.stock_quantity then
        perform set_config('app.skip_product_sync', 'on', true);
        update public.product_variants
        set stock_quantity = new.stock_quantity, updated_at = now()
        where id = v_variant.id;
        perform set_config('app.skip_product_sync', 'off', true);
      end if;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists products_single_variant_stock_sync on public.products;
create trigger products_single_variant_stock_sync
  before update of stock_quantity on public.products
  for each row execute function public.sync_single_variant_stock_from_product();
