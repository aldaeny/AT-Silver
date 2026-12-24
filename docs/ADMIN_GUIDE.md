# AT SILVER — ADMIN GUIDE

## Access

- Store admin URL: `https://atsilver.vercel.app/admin` (also linked from the main menu as **لوحة الإدارة** and footer **دخول الإدارة**).
- Sign in with the store admin email and its Supabase Auth password. Credentials are not stored in the repository.
- After the custom domain is live: `https://at-silver.store/admin`.
- Change the admin password from **الأمان** tab (minimum 8 characters; updates Supabase Auth directly).

## Dashboard tabs

| Tab | What you can do |
|---|---|
| نظرة عامة | Orders/revenue summary, task list, saved customer carts with WhatsApp links, governorate sales, top-selling products, reviews moderation with store replies, stock alerts, low-stock count |
| المنتجات | Search by name/SKU, **quick price edit** (saves immediately on blur/Enter), **quick stock edit** with +/- buttons, low-stock filter, add/edit/delete products, image upload, weight/size/origin/featured/new flags, CSV export |
| التصنيفات | Add categories, edit Arabic/English names, descriptions, image URL and display order, activate/deactivate, and delete only when no products are assigned (products must be moved first) |
| الطلبات | Search, status filter, date range filter, sort by date, status dropdown limited to valid next transitions, internal admin note, invoice printing, WhatsApp message links, CSV export |
| المخزون | Stock totals, low-stock (1-2) and out-of-stock lists, and inventory movement history (after applying the inventory migration) |
| العملاء | Read-only customer directory from placed orders (name, phone, order count, registration date, WhatsApp link) |
| أكواد الخصم | Create **and edit** percent/amount coupons with start date, expiry, max discount, usage limit, minimum order, per-customer limit and once-per-customer; enable/disable/delete; usage counts and coupon usage history table |
| سجل النشاط | Searchable/filterable administrative audit log (actor, action, entity, changed fields) recorded by database triggers after migration |
| التقارير | Active order value, delivered revenue, discounts total, delivery fees collected, governorate sales table + CSV, latest orders |
| الإعدادات | Store name/phone, Instagram/Facebook links, logo URL, free-shipping threshold, delivery fee per each of the 18 governorates (leave a field empty to disable delivery to that governorate), **إظهار الأسعار في المتجر**, announcement, homepage banners JSON |
| الأمان | Change the signed-in admin password |

## Prices & price visibility

- Prices are stored per product in IQD and can be edited from the product row (quick edit) or the product edit dialog.
- The **إظهار الأسعار في المتجر** checkbox controls whether customers see prices or the phrase «السعر عند الطلب» across the entire storefront (cards, modal, search, compare, cart, checkout, account, share messages).
- While hidden, orders still calculate their totals from the stored prices on the server; keep prices up to date before enabling visibility.

## Order statuses

Valid transitions (enforced in the admin UI now; database trigger pending migration approval):

- جديد → مؤكد أو ملغي
- مؤكد → قيد التجهيز أو ملغي
- قيد التجهيز → تم الشحن أو ملغي
- تم الشحن → تم التوصيل أو مرتجع
- تم التوصيل → مرتجع
- ملغي / مرتجع = terminal

Every change is recorded in the order status history.

## Important notes

- **Payment is cash on delivery only.** Do not advertise online payment until a gateway is integrated.
- **WhatsApp actions are manual links** — opening them prepares a message; it does not send automatically and does not change order data.
- **Coupons** are validated on the server in `check_coupon` and `place_order`.
- **Saved carts** and **stock alerts** are lists for manual follow-up; no automatic messaging is sent.
- Deleting a product with existing order items keeps order item snapshots (FK `ON DELETE SET NULL`).
