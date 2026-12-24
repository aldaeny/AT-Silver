-- Storefront price visibility is controlled from the admin settings.
alter table public.store_settings
  add column if not exists show_prices boolean not null default false;
