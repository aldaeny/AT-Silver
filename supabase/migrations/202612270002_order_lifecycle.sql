-- Prepared forward migration (NOT yet applied to production).
-- Order lifecycle: add the returned status, enforce valid transitions in the database,
-- and restore stock when an order is cancelled or returned.
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders
  add constraint orders_status_check
  check (status in ('new','confirmed','processing','shipped','delivered','cancelled','returned'));

create or replace function public.validate_order_status_transition()
returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
  if new.status is distinct from old.status then
    if not (
      (old.status = 'new' and new.status in ('confirmed','cancelled')) or
      (old.status = 'confirmed' and new.status in ('processing','cancelled')) or
      (old.status = 'processing' and new.status in ('shipped','cancelled')) or
      (old.status = 'shipped' and new.status in ('delivered','returned')) or
      (old.status = 'delivered' and new.status = 'returned')
    ) then
      raise exception 'انتقال حالة الطلب من % إلى % غير مسموح', old.status, new.status;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists orders_status_transition on public.orders;
create trigger orders_status_transition
  before update of status on public.orders
  for each row execute function public.validate_order_status_transition();

create or replace function public.track_order_status()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare v_item record; v_stock integer;
begin
 if tg_op='INSERT' then
  insert into public.order_status_history(order_id,new_status,changed_by) values(new.id,new.status,auth.uid());
 elsif new.status is distinct from old.status then
  perform set_config('app.inventory_reason', 'order:'||new.order_number, true);
  if new.status in ('cancelled','returned') and old.status not in ('cancelled','returned') then
   update public.products p set stock_quantity=p.stock_quantity+oi.quantity,updated_at=now()
   from (select product_id,sum(quantity)::integer as quantity from public.order_items where order_id=new.id and product_id is not null group by product_id) oi
   where oi.product_id=p.id;
  elsif old.status in ('cancelled','returned') and new.status not in ('cancelled','returned') then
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
