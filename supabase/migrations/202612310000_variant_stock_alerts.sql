-- Back-in-stock notifications can target a specific sold-out variant (size / colour).
alter table public.stock_alerts add column if not exists variant_label text;

drop index if exists public.stock_alerts_pending_unique;
create unique index if not exists stock_alerts_pending_unique_variant
  on public.stock_alerts(product_id, phone, coalesce(variant_label, ''))
  where sent = false;
