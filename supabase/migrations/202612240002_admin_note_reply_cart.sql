-- ملاحظة داخلية للمتجر على كل طلب (لا تظهر للعميلة).
alter table public.orders
  add column if not exists admin_note text;

-- رد المتجر على تقييمات العميلات.
alter table public.product_reviews
  add column if not exists admin_reply text;

-- مزامنة حقيبة التسوق مع حساب العميلة بين الأجهزة.
create table if not exists public.customer_carts (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  qty integer not null check (qty > 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

alter table public.customer_carts enable row level security;

drop policy if exists "customers manage own cart" on public.customer_carts;
create policy "customers manage own cart" on public.customer_carts
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update, delete on public.customer_carts to authenticated;
