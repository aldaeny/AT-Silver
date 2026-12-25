# AT SILVER — SUPABASE SETUP & MAINTENANCE

## Project facts

- Supabase project: `at-silver-store` (URL recorded in Vercel env; public client key only in browser code).
- Admin login is a Supabase Auth user with `profiles.role = 'admin'`.
- Customer login uses phone-derived emails `<digits>@customers.atsilver`.

## Migrations

All files in `supabase/migrations/` are ordered chronologically and are applied to production through `202612290000_coupon_first_order.sql` (the five 2026-12-24 migrations were applied on 2026-12-25 via SQL Editor after an in-database backup `ats_backup_premigration`; `verify-release-schema.sql` returned 50/50 PASS).

### Migrations applied 2026-12-25 (production)

1. `202612260900_categories_coupons_audit.sql` — adds `categories.name_en/description_ar/description_en/image_url/updated_at` (with English defaults for the six existing categories), `coupons.starts_at/max_discount_iqd/per_customer_limit`, and `admin_activity_logs` with admin-read RLS, admin-only change-capture triggers on products/orders/coupons/categories/store_settings (non-admin/anonymous triggers are skipped), and `log_admin_event` RPC; plus `store_settings.delivery_note`.
2. `202612270000_rate_limits_and_inventory.sql` — creates `rpc_rate_limits` table + `enforce_rate_limit` function, `inventory_movements` table with admin-read RLS, and a trigger logging every stock change on `products`.
3. `202612270001_place_order_dedupe.sql` — aggregates duplicate cart lines per product, validates UUID/quantity inputs, deterministic row locking, one order item per product, per-phone order rate limit, inventory reason tagging, returned orders excluded from once-per-customer coupon reuse.
4. `202612270002_order_lifecycle.sql` — adds `returned` status, enforces valid status transitions via trigger, restores stock on cancel/return with inventory reason tagging.
5. `202612270003_rpc_rate_limits.sql` — adds server-side rate limits to public `check_coupon` and `track_order` RPCs (and makes `track_order` volatile so the rate-limit write is allowed); includes starts_at/max_discount_iqd/per_customer_limit rules.
6. `202612280000_return_requests.sql` — creates `return_requests` (customer return/exchange requests per delivered order) with RLS: customers insert and read their own rows, admins manage all rows; grants select/insert/update to authenticated, revokes anon access, and revokes anon execute on `log_admin_event`.
7. `202612290000_coupon_first_order.sql` — adds `coupons.first_order_only` (boolean, default false) and updates `check_coupon` and `place_order` to reject codes marked first-order-only when the phone already has a non-cancelled order.

**Dependency note:** the admin UI for categories, extended coupons and activity logs expects `202612260900`; the `returned` status and new RPC rules expect `202612270001`–`202612270003`; the account return-request flow and admin return queue expect `202612280000`; the first-order-only coupon option expects `202612290000`.

## RLS summary

- Catalog active rows are public; admin writes require `is_store_admin()`.
- Orders, order items and status history are admin-managed; guest/customer access is through validated RPCs only.
- Customer-owned tables use `auth.uid()` ownership. Customer carts are also readable by admins for the saved-carts section.
- Storage bucket `product-images`: public read, admin-only writes, 8 MB max, JPEG/PNG/WebP.

## Storage & images

- Existing catalog images are repo-served static files under `public/products/instagram/` and `public/products/highlights/`.
- New admin-uploaded images go to the `product-images` bucket.
- Deleting a product does not delete uploaded storage objects automatically; review unused files periodically.

## Admin account creation

1. Create an Auth user in Supabase with the store team email and a strong password.
2. Insert/update the user's `profiles` row `role = 'admin'`.
3. Do not store admin passwords in the repository. Change the password from the store's **الأمان** tab when needed.

## Backups & retention

- Confirm Supabase plan backup retention/PITR status in the Supabase dashboard (not verified in this mission).
- Before applying future destructive migrations, take a manual backup/snapshot.

## Catalog import script

`scripts/seed-instagram-products.mjs` can import/update Instagram grid and highlight products. It needs admin credentials supplied via environment variables at run time only (`SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`) and is idempotent by slug. Re-running resets product fields for imported slugs to script defaults — avoid running it after manual price/stock edits unless intended.
