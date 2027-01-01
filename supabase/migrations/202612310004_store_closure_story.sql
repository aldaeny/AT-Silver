-- Store closure notice and editable home story section.
alter table public.store_settings add column if not exists store_closed boolean not null default false;
alter table public.store_settings add column if not exists store_closed_message text;
alter table public.store_settings add column if not exists story_title text;
alter table public.store_settings add column if not exists story_text text;
alter table public.store_settings add column if not exists story_image_url text;

notify pgrst, 'reload schema';
