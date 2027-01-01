-- Public aggregate visitor statistics for the storefront counter (last 30 days, no personal data).
create or replace function public.store_visits_stats()
returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
  select jsonb_build_object(
    'views', count(*) filter (where event = 'page_view'),
    'visitors', count(distinct session_id),
    'today_views', count(*) filter (where event = 'page_view' and created_at >= date_trunc('day', now())),
    'today_visitors', count(distinct session_id) filter (where created_at >= date_trunc('day', now()))
  )
  from public.store_events
  where created_at >= now() - interval '30 days';
$$;

revoke all on function public.store_visits_stats() from public;
grant execute on function public.store_visits_stats() to anon, authenticated;

notify pgrst, 'reload schema';
