-- Product cost for profit margin reporting, and editable store policy texts.
alter table public.products add column if not exists cost_iqd bigint check (cost_iqd is null or cost_iqd >= 0);
alter table public.store_settings add column if not exists policies jsonb not null default '{}'::jsonb;

notify pgrst, 'reload schema';
