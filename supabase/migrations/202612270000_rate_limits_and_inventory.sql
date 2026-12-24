-- Prepared forward migration (NOT yet applied to production).
-- Server-side rate limiting store + inventory movement log.
create table if not exists public.rpc_rate_limits (
  bucket text not null,
  rate_key text not null,
  window_start timestamptz not null default now(),
  hits integer not null default 0 check (hits >= 0),
  primary key (bucket, rate_key)
);
alter table public.rpc_rate_limits enable row level security;
revoke all on table public.rpc_rate_limits from anon, authenticated;

create or replace function public.enforce_rate_limit(
  p_bucket text, p_key text, p_limit integer, p_window_seconds integer
) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare v_hits integer;
begin
  if p_limit is null or p_limit < 1 or p_window_seconds is null or p_window_seconds < 1 then
    raise exception 'إعداد حد المحاولات غير صالح';
  end if;
  insert into public.rpc_rate_limits as rl(bucket, rate_key, window_start, hits)
  values (p_bucket, left(coalesce(p_key, ''), 200), now(), 1)
  on conflict(bucket, rate_key) do update set
    hits = case when rl.window_start <= now() - make_interval(secs => p_window_seconds) then 1 else rl.hits + 1 end,
    window_start = case when rl.window_start <= now() - make_interval(secs => p_window_seconds) then now() else rl.window_start end
  returning rl.hits into v_hits;
  if v_hits > p_limit then
    raise exception 'محاولات كثيرة، حاولي مرة أخرى بعد قليل';
  end if;
end $$;
revoke all on function public.enforce_rate_limit(text,text,integer,integer) from public, anon, authenticated;

create table if not exists public.inventory_movements (
  id bigint generated always as identity primary key,
  product_id uuid references public.products(id) on delete set null,
  delta integer not null,
  reason text not null default 'stock_change',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists inventory_movements_created_at on public.inventory_movements(created_at desc);
create index if not exists inventory_movements_product_id on public.inventory_movements(product_id);
alter table public.inventory_movements enable row level security;
drop policy if exists "admins read inventory movements" on public.inventory_movements;
create policy "admins read inventory movements" on public.inventory_movements
  for select to authenticated using(public.is_store_admin());
revoke all on table public.inventory_movements from anon, authenticated;
grant select on public.inventory_movements to authenticated;

create or replace function public.log_inventory_movement()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if new.stock_quantity is distinct from old.stock_quantity then
    insert into public.inventory_movements(product_id, delta, reason, created_by)
    values (
      new.id,
      new.stock_quantity - old.stock_quantity,
      coalesce(nullif(current_setting('app.inventory_reason', true), ''), 'stock_change'),
      auth.uid()
    );
  end if;
  return new;
end $$;

drop trigger if exists products_inventory_log on public.products;
create trigger products_inventory_log
  after update of stock_quantity on public.products
  for each row execute function public.log_inventory_movement();
