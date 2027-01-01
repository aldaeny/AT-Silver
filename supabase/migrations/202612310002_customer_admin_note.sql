-- Internal admin note for customers, visible to store admins only.
alter table public.customers add column if not exists admin_note text;

notify pgrst, 'reload schema';
