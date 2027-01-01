-- Storefront visit tracking and conversion funnel events (anonymous, no personal data).
create table if not exists public.store_events (
  id bigint generated always as identity primary key,
  session_id text not null,
  event text not null,
  product_id uuid references public.products(id) on delete set null,
  path text not null default '',
  lcp_ms integer,
  created_at timestamptz not null default now()
);
create index if not exists store_events_created_at on public.store_events(created_at desc);
create index if not exists store_events_event on public.store_events(event);

alter table public.store_events enable row level security;
drop policy if exists "admins read store events" on public.store_events;
create policy "admins read store events" on public.store_events
  for select to authenticated using(public.is_store_admin());
revoke all on table public.store_events from anon, authenticated;
grant select on public.store_events to authenticated;

create or replace function public.log_store_event(
  p_session text,
  p_event text,
  p_product_id uuid default null,
  p_path text default null,
  p_lcp_ms integer default null
) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare v_product uuid;
begin
  if p_event not in ('page_view','open_product','add_to_cart','start_checkout','place_order') then
    raise exception 'حدث غير معروف';
  end if;
  if p_session is null or p_session !~ '^[a-zA-Z0-9-]{8,64}$' then
    raise exception 'معرّف الجلسة غير صالح';
  end if;
  perform public.enforce_rate_limit('log_store_event', p_session, 300, 300);
  if p_lcp_ms is not null and (p_lcp_ms < 0 or p_lcp_ms > 120000) then
    raise exception 'قيمة زمن التحميل غير صالحة';
  end if;
  if p_product_id is not null then
    select id into v_product from public.products where id = p_product_id;
  end if;
  insert into public.store_events(session_id, event, product_id, path, lcp_ms)
  values (p_session, p_event, v_product, left(coalesce(p_path, ''), 180), p_lcp_ms);
end $$;

revoke all on function public.log_store_event(text,text,uuid,text,integer) from public;
grant execute on function public.log_store_event(text,text,uuid,text,integer) to anon, authenticated;

-- Admin-only cleanup of events older than 90 days, called when the dashboard loads.
create or replace function public.prune_store_events()
returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare v_count integer;
begin
  if not public.is_store_admin() then
    raise exception 'غير مصرّح';
  end if;
  delete from public.store_events where created_at < now() - interval '90 days';
  get diagnostics v_count = row_count;
  return v_count;
end $$;

revoke all on function public.prune_store_events() from public;
grant execute on function public.prune_store_events() to authenticated;
