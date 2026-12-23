-- الأكثر مبيعاً: يجمع كميات القطع من الطلبات المؤكدة ليقرأها المتجر دون تسجيل دخول.
create or replace function public.best_selling_products(p_limit integer default 8)
returns table (product_id uuid, total_qty bigint)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select oi.product_id, sum(oi.quantity)::bigint as total_qty
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  where o.status = 'confirmed'
    and oi.product_id is not null
  group by oi.product_id
  order by total_qty desc, oi.product_id
  limit least(greatest(coalesce(p_limit, 8), 1), 24);
$$;

revoke all on function public.best_selling_products(integer) from public;
grant execute on function public.best_selling_products(integer) to anon, authenticated;
