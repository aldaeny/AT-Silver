-- Editable FAQ list and homepage hero copy.
alter table public.store_settings add column if not exists faq jsonb not null default '[]'::jsonb;
alter table public.store_settings add column if not exists hero_title text;
alter table public.store_settings add column if not exists hero_lead text;
alter table public.store_settings add column if not exists hero_image_url text;

notify pgrst, 'reload schema';
