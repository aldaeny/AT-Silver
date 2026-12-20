-- AT SILVER store schema. Apply with `supabase db push` or the Supabase SQL editor.
create extension if not exists pgcrypto;

create table if not exists public.categories (
  id text primary key, name text not null, slug text unique not null, sort_order integer not null default 0, is_active boolean not null default true
);
insert into public.categories(id,name,slug,sort_order) values
 ('rings','الخواتم الفضية','rings',1),('necklaces','السلاسل والقلائد','necklaces',2),('bracelets','الأساور','bracelets',3),
 ('earrings','الحلقان','earrings',4),('sets','الأطقم الفضية','sets',5),('men','الإكسسوارات الرجالية','men',6)
on conflict(id) do nothing;

create table if not exists public.products (
 id uuid primary key default gen_random_uuid(), name text not null, slug text unique not null, description text not null default '',
 price_iqd bigint not null check(price_iqd >= 0), compare_at_iqd bigint check(compare_at_iqd is null or compare_at_iqd >= 0),
 category_id text not null references public.categories(id), images text[] not null default '{}',
 stock_quantity integer not null default 0 check(stock_quantity >= 0), sku text unique not null,
 origin_verified boolean not null default false, is_featured boolean not null default false,
 is_new boolean not null default false, is_active boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists products_active_category on public.products(is_active,category_id);

create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 role text not null default 'customer' check(role in ('customer','admin')), created_at timestamptz not null default now()
);
create or replace function public.create_profile_for_auth_user() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin insert into public.profiles(id,role) values(new.id,'customer') on conflict(id) do nothing; return new; end $$;
drop trigger if exists auth_user_profile on auth.users;
create trigger auth_user_profile after insert on auth.users for each row execute function public.create_profile_for_auth_user();
create or replace function public.is_store_admin() returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select 1 from public.profiles where id=auth.uid() and role='admin'); $$;

create table if not exists public.customers (
 id uuid primary key default gen_random_uuid(), full_name text not null, phone text not null unique,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create sequence if not exists public.order_number_seq;
create table if not exists public.orders (
 id uuid primary key default gen_random_uuid(), order_number text unique not null,
 customer_id uuid references public.customers(id) on delete set null,
 customer_name text not null, phone text not null, governorate text not null, city text not null, address text not null, notes text,
 status text not null default 'new' check(status in ('new','confirmed','processing','shipped','delivered','cancelled')),
 subtotal_iqd bigint not null check(subtotal_iqd >= 0), delivery_fee_iqd bigint not null default 0 check(delivery_fee_iqd >= 0),
 total_iqd bigint not null check(total_iqd >= 0), payment_method text not null default 'cod' check(payment_method='cod'),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists orders_created_at on public.orders(created_at desc);
create index if not exists orders_status on public.orders(status);
create table if not exists public.order_items (
 id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade,
 product_id uuid references public.products(id) on delete set null, product_name text not null,
 sku text not null, unit_price_iqd bigint not null check(unit_price_iqd >= 0), quantity integer not null check(quantity > 0),
 line_total_iqd bigint not null check(line_total_iqd >= 0)
);
create table if not exists public.order_status_history (
 id bigint generated always as identity primary key, order_id uuid not null references public.orders(id) on delete cascade,
 old_status text, new_status text not null, changed_by uuid references auth.users(id) on delete set null,
 changed_at timestamptz not null default now()
);
create or replace function public.track_order_status() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare v_item record; v_stock integer;
begin
 if tg_op='INSERT' then
  insert into public.order_status_history(order_id,new_status,changed_by) values(new.id,new.status,auth.uid());
 elsif new.status is distinct from old.status then
  -- Return reserved inventory on cancellation; reserve it again if a cancelled order is reopened.
  if new.status='cancelled' and old.status<>'cancelled' then
   update public.products p set stock_quantity=p.stock_quantity+oi.quantity,updated_at=now()
   from (select product_id,sum(quantity)::integer as quantity from public.order_items where order_id=new.id and product_id is not null group by product_id) oi
   where oi.product_id=p.id;
  elsif old.status='cancelled' and new.status<>'cancelled' then
   for v_item in select product_id,sum(quantity)::integer as quantity from public.order_items where order_id=new.id and product_id is not null group by product_id loop
    select stock_quantity into v_stock from public.products where id=v_item.product_id for update;
    if v_stock is null or v_stock<v_item.quantity then raise exception 'لا يتوفر مخزون كافٍ لإعادة فتح هذا الطلب'; end if;
    update public.products set stock_quantity=stock_quantity-v_item.quantity,updated_at=now() where id=v_item.product_id;
   end loop;
  end if;
  insert into public.order_status_history(order_id,old_status,new_status,changed_by) values(new.id,old.status,new.status,auth.uid());
 end if;
 return new;
end $$;
drop trigger if exists orders_status_history on public.orders;
create trigger orders_status_history after insert or update of status on public.orders for each row execute function public.track_order_status();

create table if not exists public.store_settings (
 id integer primary key default 1 check(id=1), store_name text not null default 'AT SILVER', phone text not null default '07804221305',
 instagram_url text not null default 'https://www.instagram.com/a.t.silver/', facebook_url text not null default 'https://www.facebook.com/',
 delivery_fees jsonb not null default '{}'::jsonb, announcement text not null default '', homepage_banners jsonb not null default '[]'::jsonb,
 logo_url text, updated_at timestamptz not null default now()
);
insert into public.store_settings(id) values(1) on conflict(id) do nothing;
create table if not exists public.favorites (
 user_id uuid not null references auth.users(id) on delete cascade, product_id uuid not null references public.products(id) on delete cascade,
 created_at timestamptz not null default now(), primary key(user_id,product_id)
);

-- Atomic order placement. Prices, names, and stock are always read from the database, never trusted from the browser.
create or replace function public.place_order(
 p_customer_name text, p_phone text, p_governorate text, p_city text, p_address text,
 p_notes text, p_items jsonb
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_customer_id uuid; v_order_id uuid; v_order_number text; v_subtotal bigint:=0; v_delivery_fee bigint:=0; v_item jsonb; v_product public.products%rowtype; v_qty integer;
begin
 if length(trim(coalesce(p_customer_name,'')))<3 or length(trim(coalesce(p_city,'')))<1 or length(trim(coalesce(p_address,'')))<8 then raise exception 'يرجى إدخال بيانات التوصيل كاملة'; end if;
 if p_phone !~ '^07[0-9]{9}$' then raise exception 'رقم الهاتف العراقي غير صحيح'; end if;
 if p_governorate not in ('بغداد','البصرة','نينوى','أربيل','النجف','كربلاء','السليمانية','ذي قار','ديالى','الأنبار','بابل','كركوك','واسط','صلاح الدين','القادسية','ميسان','المثنى','دهوك') then raise exception 'المحافظة غير معروفة'; end if;
 if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>30 then raise exception 'سلة التسوق غير صالحة'; end if;
 select coalesce(nullif(delivery_fees->>'default','')::bigint,0) into v_delivery_fee from public.store_settings where id=1;
 if v_delivery_fee<0 or v_delivery_fee>1000000 then raise exception 'رسوم التوصيل غير صالحة'; end if;
 insert into public.customers(full_name,phone) values(trim(p_customer_name),p_phone)
 on conflict(phone) do update set full_name=excluded.full_name,updated_at=now() returning id into v_customer_id;
 for v_item in select value from jsonb_array_elements(p_items) loop
  if (v_item->>'quantity') !~ '^[0-9]+$' then raise exception 'كمية المنتج غير صالحة'; end if;
  v_qty:=(v_item->>'quantity')::integer;
  if v_qty<1 or v_qty>50 then raise exception 'كمية المنتج غير صالحة'; end if;
  select * into v_product from public.products where id=(v_item->>'product_id')::uuid and is_active=true for update;
  if not found then raise exception 'إحدى القطع لم تعد متاحة'; end if;
  if v_product.stock_quantity<v_qty then raise exception 'الكمية المتاحة من % غير كافية',v_product.name; end if;
  v_subtotal:=v_subtotal+(v_product.price_iqd*v_qty);
 end loop;
 v_order_number:='AT-'||to_char(now() at time zone 'UTC','YYYYMMDD')||'-'||lpad(nextval('public.order_number_seq')::text,6,'0');
 insert into public.orders(order_number,customer_id,customer_name,phone,governorate,city,address,notes,subtotal_iqd,delivery_fee_iqd,total_iqd,payment_method)
 values(v_order_number,v_customer_id,trim(p_customer_name),p_phone,p_governorate,trim(p_city),trim(p_address),nullif(trim(coalesce(p_notes,'')),''),v_subtotal,v_delivery_fee,v_subtotal+v_delivery_fee,'cod') returning id into v_order_id;
 for v_item in select value from jsonb_array_elements(p_items) loop
  v_qty:=(v_item->>'quantity')::integer;
  select * into v_product from public.products where id=(v_item->>'product_id')::uuid for update;
  insert into public.order_items(order_id,product_id,product_name,sku,unit_price_iqd,quantity,line_total_iqd)
  values(v_order_id,v_product.id,v_product.name,v_product.sku,v_product.price_iqd,v_qty,v_product.price_iqd*v_qty);
  update public.products set stock_quantity=stock_quantity-v_qty,updated_at=now() where id=v_product.id;
 end loop;
 return jsonb_build_object('id',v_order_id,'order_number',v_order_number,'subtotal_iqd',v_subtotal,'delivery_fee_iqd',v_delivery_fee,'total_iqd',v_subtotal+v_delivery_fee);
end $$;
revoke all on function public.place_order(text,text,text,text,text,text,jsonb) from public;
grant execute on function public.place_order(text,text,text,text,text,text,jsonb) to anon,authenticated;

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.profiles enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.store_settings enable row level security;
alter table public.favorites enable row level security;

drop policy if exists "active categories readable" on public.categories;
create policy "active categories readable" on public.categories for select using(is_active or public.is_store_admin());
drop policy if exists "active products readable" on public.products;
create policy "active products readable" on public.products for select using(is_active or public.is_store_admin());
drop policy if exists "admins manage categories" on public.categories;
create policy "admins manage categories" on public.categories for all to authenticated using(public.is_store_admin()) with check(public.is_store_admin());
drop policy if exists "admins manage products" on public.products;
create policy "admins manage products" on public.products for all to authenticated using(public.is_store_admin()) with check(public.is_store_admin());
drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles for select to authenticated using(id=auth.uid() or public.is_store_admin());
drop policy if exists "admins manage profiles" on public.profiles;
create policy "admins manage profiles" on public.profiles for all to authenticated using(public.is_store_admin()) with check(public.is_store_admin());
drop policy if exists "admins read customers" on public.customers;
create policy "admins read customers" on public.customers for select to authenticated using(public.is_store_admin());
drop policy if exists "admins update customers" on public.customers;
create policy "admins update customers" on public.customers for update to authenticated using(public.is_store_admin()) with check(public.is_store_admin());
drop policy if exists "admins manage orders" on public.orders;
create policy "admins manage orders" on public.orders for all to authenticated using(public.is_store_admin()) with check(public.is_store_admin());
drop policy if exists "admins manage order items" on public.order_items;
create policy "admins manage order items" on public.order_items for all to authenticated using(public.is_store_admin()) with check(public.is_store_admin());
drop policy if exists "admins read order history" on public.order_status_history;
create policy "admins read order history" on public.order_status_history for select to authenticated using(public.is_store_admin());
drop policy if exists "public read settings" on public.store_settings;
create policy "public read settings" on public.store_settings for select using(true);
drop policy if exists "admins update settings" on public.store_settings;
create policy "admins update settings" on public.store_settings for all to authenticated using(public.is_store_admin()) with check(public.is_store_admin());
drop policy if exists "users manage own favorites" on public.favorites;
create policy "users manage own favorites" on public.favorites for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());

grant select on public.categories,public.products,public.store_settings to anon,authenticated;
grant select,insert,update,delete on public.categories,public.products to authenticated;
grant select,insert,update,delete on public.orders,public.order_items,public.store_settings to authenticated;
grant select on public.customers,public.order_status_history to authenticated;
grant select,insert,delete on public.favorites to authenticated;
grant select on public.profiles to authenticated;

-- Product photos: create this public bucket for storefront image delivery; admin-only writes enforced by Storage RLS.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('product-images','product-images',true,8388608,array['image/jpeg','image/png','image/webp']) on conflict(id) do nothing;
drop policy if exists "public read product images" on storage.objects;
create policy "public read product images" on storage.objects for select using(bucket_id='product-images');
drop policy if exists "admins upload product images" on storage.objects;
create policy "admins upload product images" on storage.objects for insert to authenticated with check(bucket_id='product-images' and public.is_store_admin());
drop policy if exists "admins update product images" on storage.objects;
create policy "admins update product images" on storage.objects for update to authenticated using(bucket_id='product-images' and public.is_store_admin()) with check(bucket_id='product-images' and public.is_store_admin());
drop policy if exists "admins delete product images" on storage.objects;
create policy "admins delete product images" on storage.objects for delete to authenticated using(bucket_id='product-images' and public.is_store_admin());
