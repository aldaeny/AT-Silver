# AT SILVER — DATABASE AUDIT

Project: Supabase `at-silver-store` (PostgreSQL).
Migrations inspected in chronological order: 22 files in `supabase/migrations/` (init through `202612260001_show_prices_toggle.sql`).

## Schema overview (verified from migrations)

- **Catalog:** `categories`, `products` (price, compare_at, images[], stock, SKU, origin_verified, flags, weight_g, size, img_pos, img_zoom).
- **Customers & orders:** `customers`, `orders` (status check: new/confirmed/processing/shipped/delivered/cancelled; coupon/gift/discount/delivery columns), `order_items`, `order_status_history`, `order_number_seq`.
- **Account:** `profiles` (role, name, phone, notify preference), `customer_addresses`, `customer_carts`, `favorites`, `stock_alerts`, `product_reviews`.
- **Commerce config:** `coupons` (percent/amount, expiry, usage limit, min order, once-per-customer), `store_settings` (delivery_fees JSONB per governorate, free_shipping_threshold, show_prices).
- **Storage:** public bucket `product-images`, 8 MB limit, JPEG/PNG/WebP, admin-only insert/update/delete policies.

## Frontend ↔ database contract verification

| Function | Frontend expectation | Database result | Status |
|---|---|---|---|
| `place_order` | returns `order_number`, `subtotal_iqd`, `discount_iqd`, `delivery_fee_iqd`, `total_iqd`, `gift_wrap`, `gift_message` | Matches signature and JSON keys in `202612250001` | Verified (code) and live-tested previously (order created, stock 5→4, gift fields saved) |
| `track_order(p_order_number, p_phone)` | `order_number`, `status`, `history[{status,changed_at}]`, `items[{product_id,product_name,quantity}]`; no address/name leak | `202612230002` returns exactly these fields after phone match | Verified previously via live RPC on a test order |
| `check_coupon(p_code,p_subtotal,p_phone)` | `valid`, `message`, `coupon_code`, `discount_iqd` | Matches | Verified (code); not exercised live this mission (no active coupons) |
| `cancel_customer_order` | new → cancelled only for owner | Owns check via phone/email, status guard, restock via trigger | Verified (code) |
| Customer functions (`customer_orders`, phone change, reviews, address CRUD) | RLS + RPC | Present with RLS policies; grants restricted | Verified (code); isolation not live-tested per user in this mission |

## Critical findings

1. **Duplicate product lines in `place_order` (fixed in prepared migration):** the applied function validated stock per line before deducting, so two lines of the same product could pass validation individually; the `stock_quantity >= 0` constraint rolled the transaction back, preventing oversell but producing an opaque failure. Prepared migration `202612270001_place_order_dedupe.sql` aggregates quantities per product, validates UUID/quantity inputs, locks rows in deterministic product-id order, stores one order item per product, and excludes `returned` orders from once-per-customer coupon reuse. **Not applied to production.**
2. **Order lifecycle enforcement (prepared migration):** added `returned` to the status constraint, a BEFORE UPDATE trigger enforcing valid transitions (`new→confirmed/cancelled`, `confirmed→processing/cancelled`, `processing→shipped/cancelled`, `shipped→delivered/returned`, `delivered→returned`), and restocking on `cancelled`/`returned`. `new` remains the database value for pending orders to avoid renaming existing data/contracts. Prepared migration `202612270002_order_lifecycle.sql`. **Not applied to production.**
3. **`202612260001_show_prices_toggle.sql`** was applied to production before this mission (column exists, `show_prices = false` currently) using the Supabase SQL editor.

## Prepared forward migrations (none applied to production in this mission)

- `202612260900_categories_coupons_audit.sql` — category English/description/image/updated_at fields with English defaults for existing categories; coupon `starts_at`, `max_discount_iqd`, `per_customer_limit`; `admin_activity_logs` table (admin-read RLS only) + change-capture triggers on products/orders/coupons/categories/store_settings (customer PII keys removed from logged JSON) + `log_admin_event` RPC for security events.
- `202612270000_rate_limits_and_inventory.sql` — `rpc_rate_limits` table, `enforce_rate_limit` function, `inventory_movements` table with admin-only read policy, and `products_inventory_log` trigger logging every stock delta with reason.
- `202612270001_place_order_dedupe.sql` — aggregates duplicate product lines per product, validates UUID/quantity inputs, locks rows in product-id order, stores one order item per product, applies per-phone order rate limit (10 / 10 min), tags inventory movements with the order number, and excludes `returned` orders from once-per-customer coupon reuse.
- `202612270002_order_lifecycle.sql` — adds `returned` status, enforces valid transitions with a BEFORE UPDATE trigger, and restocks on `cancelled`/`returned` (with inventory reason tagging).
- `202612270003_rpc_rate_limits.sql` — adds rate limits to public `check_coupon` (60 / 5 min per phone or `no_phone`) and `track_order` (20 / 5 min per order number), and makes `track_order` volatile so the rate-limit write is permitted.

**Note:** these SQL files are code-reviewed but were not executed against a database in this mission (no disposable DB available; production apply requires owner approval). Validate in order on a disposable project before applying.

## RLS and grants (summary)

- Products/categories: public read active; admin write via `is_store_admin()`.
- Orders/order items/history: admin manage; customer/anon access limited to RPCs and tracking.
- Customers: admin read/update only; no delete grant.
- Profiles: self read/update (name/notify columns restricted as designed), admin read/manage.
- Favorites/carts/addresses: owner-only `auth.uid()` policies; customer_carts also readable by admins.
- Reviews: visible reviews public read; submission via validated RPC; admin moderation.
- `is_store_admin()` is `stable security definer` with fixed `search_path=public,pg_temp`, reading `profiles`.

## Recommendations

- Apply the two prepared migrations after testing; add integration tests for duplicate cart lines, invalid transitions and returned stock restoration.
- Generate TypeScript database types instead of hand-maintained interfaces.
- Add server-side rate limiting for public RPCs (see SECURITY_AUDIT).
- No fabricated stock/prices were changed by this mission.
