-- Optional weight and size per product. Both stay hidden in the storefront until set in the admin.
alter table public.products
  add column if not exists weight_g numeric(8,2) check (weight_g is null or weight_g > 0),
  add column if not exists size text;
