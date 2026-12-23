-- تفضيلات إشعارات العميلة: تذكير واتساب جاهز بحالة الطلب عند تغيّره،
-- يُخزن في ملف العميلة، وتقرأه الإدارة لتخصيص نص الرسالة عند فتحها يدوياً.
alter table public.profiles
  add column if not exists whatsapp_updates boolean not null default true;

revoke update on table public.profiles from authenticated;
grant update (name, whatsapp_updates) on table public.profiles to authenticated;

drop policy if exists "admins read all profiles" on public.profiles;
create policy "admins read all profiles" on public.profiles
  for select to authenticated
  using (public.is_store_admin());
