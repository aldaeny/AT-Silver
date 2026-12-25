# AT SILVER — OPERATIONS GUIDE

## Daily routine

1. Open the admin dashboard and review **نظرة عامة → متابعة المهام**: hidden reviews, unsent stock-alert requests, low-stock items, new unseen orders.
2. Open **الطلبات**: confirm new orders by phone/WhatsApp, move status through the allowed flow, add internal notes when needed.
3. After delivery, mark the order **تم التوصيل** so sales reports and review eligibility reflect reality.
4. Prepare a customer tracking link from the order detail page (`/track?order=...&phone=...`).

## Order handling & exceptions

- **Cancel:** only before shipping. Cancelling restores product stock automatically via the existing database trigger. Returning an order (`مرتجع`) requires migration `202612270002` to be applied; after that it also restores stock.
- **Returns:** keep the order status `مرتجع` and adjust stock manually if a migration is not applied yet.
- **Customer cancellation:** customers can cancel only while status is `جديد`.

## Catalog updates

- Prefer editing products in the dashboard (prices, stock, images, flags).
- Bulk import script `scripts/seed-instagram-products.mjs` exists for Instagram imports; re-running it overwrites script-managed slugs back to defaults, so avoid it after manual price edits unless intended.
- Product images uploaded in admin are stored in Supabase Storage (`product-images`); deleting a product does not remove uploaded files automatically.

## Pricing & delivery settings

- Set **أجور التوصيل لكل محافظة** in Settings — all governorates are currently `0` (free delivery) until configured.
- Configure the free-shipping threshold if desired.
- After entering real prices, enable **إظهار الأسعار في المتجر**.

## Security operations

- Rotate the admin password from the **الأمان** tab; never commit credentials or service keys.
- Keep the Supabase service_role key out of Vercel `VITE_` variables.
- Monitor Supabase Auth and database logs from the Supabase dashboard.
- Take a database backup before applying migrations (backup retention depends on the Supabase plan — verify it).

## Release / deployment process

1. Make changes on the repository; unit tests + TypeScript + build run via `npm run build`.
2. Review `git diff`; commit with a focused message.
3. Apply any required forward migrations first (production schema is applied through `202612290000_coupon_first_order.sql`).
4. Deploy from `main` to Vercel after owner approval and verify the deployment commit SHA.
5. Run smoke checks: storefront load, admin login, price visibility toggle, test order + tracking cleanup.

## Monitoring & incident response

- No external error-monitoring service is configured. If a customer reports an issue, check the Vercel deployment status/logs and Supabase logs, then reproduce via a tracking or test order in a safe manner.
- If the database is unreachable, the storefront shows an error banner and no demo products are shown in production.

## Pending operational items

- DNS A record `@ → 76.76.21.21` at Hostinger (custom domain activation).
- Final prices and delivery fees.
- Apply pending DB migrations after approval/testing.
- Rotate admin password (previously shared in chat).
- Optional: remove empty `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` env keys from Vercel.
