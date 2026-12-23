-- تقييم القطع بعد الاستلام: العميلة تقيّم قطعة من طلب وصل إلى حالة التوصيل،
-- وتثبت ملكية الطلب برقمه ورقم هاتفها، كما في تتبّع الطلب.
create table if not exists public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  order_number text not null,
  rating smallint not null check (rating between 1 and 5),
  comment text not null default '',
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  unique (order_id, product_id)
);

create index if not exists product_reviews_product on public.product_reviews(product_id);

alter table public.product_reviews enable row level security;

drop policy if exists "visible reviews readable" on public.product_reviews;
create policy "visible reviews readable" on public.product_reviews
  for select using (is_visible);

drop policy if exists "admins manage reviews" on public.product_reviews;
create policy "admins manage reviews" on public.product_reviews
  for all to authenticated
  using (public.is_store_admin())
  with check (public.is_store_admin());

grant select on public.product_reviews to anon, authenticated;

create or replace function public.submit_product_review(
  p_order_number text,
  p_phone text,
  p_product_id uuid,
  p_rating smallint,
  p_comment text default ''
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
  v_phone text;
  v_comment text;
begin
  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'التقييم يجب أن يكون بين نجمة واحدة وخمس نجوم';
  end if;

  if length(trim(coalesce(p_order_number, ''))) < 1 then
    raise exception 'رقم الطلب مطلوب';
  end if;

  v_phone := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if v_phone !~ '^07[0-9]{9}$' then
    raise exception 'رقم الهاتف العراقي غير صحيح';
  end if;

  select * into v_order
  from public.orders
  where order_number = upper(trim(p_order_number))
    and phone = v_phone;
  if not found then
    raise exception 'لم نعثر على طلب بهذه البيانات';
  end if;

  if v_order.status <> 'delivered' then
    raise exception 'يمكن التقييم بعد توصيل الطلب فقط';
  end if;

  if not exists (
    select 1 from public.order_items
    where order_id = v_order.id and product_id = p_product_id
  ) then
    raise exception 'هذه القطعة ليست ضمن هذا الطلب';
  end if;

  v_comment := left(trim(coalesce(p_comment, '')), 500);

  insert into public.product_reviews (product_id, order_id, order_number, rating, comment)
  values (p_product_id, v_order.id, v_order.order_number, p_rating, v_comment)
  on conflict (order_id, product_id) do update
    set rating = excluded.rating,
        comment = excluded.comment,
        is_visible = true,
        created_at = now();

  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.submit_product_review(text, text, uuid, smallint, text) from public;
grant execute on function public.submit_product_review(text, text, uuid, smallint, text) to anon, authenticated;
