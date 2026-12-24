-- Prepared forward migration (NOT yet applied to production).
-- Category management fields, extended coupon rules, and admin activity audit log.
alter table public.categories
  add column if not exists name_en text,
  add column if not exists description_ar text,
  add column if not exists description_en text,
  add column if not exists image_url text,
  add column if not exists updated_at timestamptz not null default now();
update public.categories set name_en = case id
  when 'rings' then 'Silver Rings'
  when 'necklaces' then 'Necklaces & Pendants'
  when 'bracelets' then 'Bracelets'
  when 'earrings' then 'Earrings'
  when 'sets' then 'Silver Sets'
  when 'men' then 'Men''s Accessories'
  else name_en end
where name_en is null;

alter table public.coupons
  add column if not exists starts_at timestamptz,
  add column if not exists max_discount_iqd bigint check (max_discount_iqd is null or max_discount_iqd >= 0),
  add column if not exists per_customer_limit integer check (per_customer_limit is null or per_customer_limit >= 1);
alter table public.store_settings
  add column if not exists delivery_note text not null default '';

create table if not exists public.admin_activity_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  actor_email text,
  action text not null,
  entity text not null,
  entity_id text,
  old_values jsonb,
  new_values jsonb,
  created_at timestamptz not null default now()
);
create index if not exists admin_activity_logs_created_at on public.admin_activity_logs(created_at desc);
create index if not exists admin_activity_logs_entity on public.admin_activity_logs(entity, entity_id);
alter table public.admin_activity_logs enable row level security;
drop policy if exists "admins read activity logs" on public.admin_activity_logs;
create policy "admins read activity logs" on public.admin_activity_logs
  for select to authenticated using(public.is_store_admin());
revoke all on table public.admin_activity_logs from anon, authenticated;
grant select on table public.admin_activity_logs to authenticated;

create or replace function public.log_admin_activity() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_actor uuid := auth.uid();
  v_email text;
  v_action text;
  v_entity_id text;
  v_old jsonb;
  v_new jsonb;
  v_prev jsonb;
  v_next jsonb;
begin
  if not (v_actor is null or public.is_store_admin()) then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  if tg_op = 'INSERT' then
    v_action := 'create';
    v_next := to_jsonb(new);
  elsif tg_op = 'UPDATE' then
    v_action := 'update';
    v_prev := to_jsonb(old);
    v_next := to_jsonb(new);
  else
    v_action := 'delete';
    v_prev := to_jsonb(old);
  end if;
  v_entity_id := coalesce(v_next->>'id', v_prev->>'id', v_next->>'order_number', v_prev->>'order_number', v_next->>'code', v_prev->>'code');
  if v_prev is not null then
    v_old := v_prev - 'phone' - 'customer_name' - 'address' - 'notes' - 'gift_message' - 'admin_note';
  end if;
  if v_next is not null then
    v_new := v_next - 'phone' - 'customer_name' - 'address' - 'notes' - 'gift_message' - 'admin_note';
  end if;
  if v_actor is not null then
    select email into v_email from auth.users where id = v_actor;
  end if;
  insert into public.admin_activity_logs(actor_id, actor_email, action, entity, entity_id, old_values, new_values)
  values (v_actor, v_email, v_action, tg_table_name, left(v_entity_id, 200), v_old, v_new);
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['products','orders','coupons','categories','store_settings'] loop
    execute format('drop trigger if exists admin_activity_%s on public.%I', t, t);
    execute format('create trigger admin_activity_%s after insert or update or delete on public.%I for each row execute function public.log_admin_activity()', t, t);
  end loop;
end $$;

create or replace function public.log_admin_event(
  p_action text, p_entity text, p_entity_id text default null, p_details jsonb default '{}'::jsonb
) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if not public.is_store_admin() then raise exception 'غير مصرح'; end if;
  insert into public.admin_activity_logs(actor_id, actor_email, action, entity, entity_id, new_values)
  values (
    auth.uid(),
    (select email from auth.users where id = auth.uid()),
    left(trim(coalesce(p_action, 'event')), 50),
    left(trim(coalesce(p_entity, 'admin')), 50),
    left(p_entity_id, 200),
    coalesce(p_details, '{}'::jsonb)
  );
end $$;
revoke all on function public.log_admin_event(text,text,text,jsonb) from public;
grant execute on function public.log_admin_event(text,text,text,jsonb) to authenticated;
