-- ضبط قصّ صورة المنتج: موضع الصورة ونسبة تكبيرها تتحكم بهما الإدارة
-- لكل منتج، فتظهر القطعة في بطاقة المنتج بدل حواف الصورة الواسعة.
alter table public.products
  add column if not exists img_pos text,
  add column if not exists img_zoom numeric
    check (img_zoom is null or (img_zoom >= 1 and img_zoom <= 4));
