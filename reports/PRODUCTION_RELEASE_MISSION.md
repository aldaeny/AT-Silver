# AT SILVER — FINAL PRODUCTION COMPLETION MISSION REPORT

Date: 2026-12-24
Mode: autonomous, strict, release-engineering (production changes held behind owner approval boundary)

## 1. Baseline verified

| Item | Verified state | Evidence |
|---|---|---|
| Repository | `main`, clean at start, synced with `origin/main` | `git_status` / `git_fetch` |
| Baseline commit | `d28319a` (Magic UI-inspired effects); candidate release commit: `ba2bed2` | `git_log` |
| Production deployment | `dpl_GbzuyNorcSYPh8dbrBUnzki7dKZj`, state `READY`, production alias `atsilver.vercel.app`, git SHA `d28319a` | Vercel `list_deployments` |
| Production frontend smoke | Loaded 133 products, theme toggle works and persists, scroll progress tracks scroll, no uncaught errors, no broken images | Browser inspector on `https://atsilver.vercel.app` |
| Production database schema | Pending migrations **not applied**: read-only REST probes returned 400 for `store_settings.delivery_note`, `coupons.starts_at/max_discount_iqd/per_customer_limit` and `categories.name_en/...`; 404 for `admin_activity_logs`, `inventory_movements`, `rpc_rate_limits` | Read-only REST probes from production page context |
| RLS (live, anon key) | `customers`, `orders`, `coupons`, `profiles`, `stock_alerts`, `customer_addresses`, `customer_carts`, `phone_change_requests`, `favorites`, `product_reviews` return 0 rows to anon; `products` returns public active rows | Same REST probe (read-only) |
| Admin dashboard | Existing browser session opened `/admin` directly; all 11 tabs rendered with no error text, no console errors; Settings form renders all fields incl. `delivery_note` (read-only; no writes made) | Browser inspector on production `/admin` |
| Official domain | `at-silver.store` still Hostinger parked (`A 2.57.91.91`, nameservers `hermes/artemis.dns-parking.com`, Vercel reports `misconfigured: true`); project domains `at-silver.store` + `www.at-silver.store` are verified in Vercel with www → apex 308 | Vercel domain config + `web_fetch` of domain |
| Automated tests | 32 tests: 10 commerce + 9 migration contracts + 8 theme + 5 release contracts | `tests/*.test.mjs` inventory; all executed in preview build |
| Build / typecheck | Icon pipeline + `node --test` + `tsc -b` + `vite build` passed; preview published `https://at-silver-krd0--preview.freemilk.app` | `publish_preview` result |

## 2. Authorized fixes delivered in candidate `ba2bed2`

### Bugs / production blockers fixed
- **Accessibility / keyboard:** added reusable stacked `useFocusTrap` hook (`src/hooks/useFocusTrap.ts`) — moves focus into dialogs, traps Tab/Shift+Tab, restores focus to the opener, handles Escape, and lets only the topmost dialog react (nested fullscreen viewer no longer closes the product modal).
  - Applied to: cart drawer, product modal, fullscreen photo viewer, checkout modal, order-success dialog, order tracking modal, admin category modal, admin product modal, admin order-detail modal.
  - Fullscreen photo keeps `aria-hidden` on the underlying product dialog while open and has its own label.
- **Cart drawer Escape** now closes the drawer and restores focus to the bag button; `body` scroll restores.
- **Modal height on short/emulated viewports:** replaced `100svh` heights with `100vh` → `100dvh` fallbacks for product, checkout, tracking, admin-product modals and photo viewer; `.modal-scrim` scrolls if needed with `align-items: safe center`. Desktop product modal measured **1040×660** (was collapsed to 221 px in some environments).
- **Header nav wrapping at 1280 px:** added `white-space: nowrap` and a ≤1320 px gap/font adjustment; nav verified on one line at 1280.
- **Admin category delete button contrast:** added styled `.orders-table .delete-btn` using theme tokens.
- **Admin activity log trigger:** `202612260900` now skips null/non-admin actors (`if v_actor is null or not public.is_store_admin() then return ...`), so anonymous orders are not logged as admin activity (pending migration, not applied).
- **Order success focus handling** uses one shared `closeOrderSuccess` helper and its own trap; focus returns safely.
- **Brown leather brand icon supplied by owner:** moved to `scripts/assets/at-silver-brown-leather.png`; `scripts/build-icons.mjs` decodes/resizes it (pure Node + zlib, no new dependency) into `icon-1024`, `pwa-512`, `pwa-192`, `apple-touch-icon`, `favicon.png` and `favicon.ico` at build/dev time. Preview favicon verified 64×64 (~10 KB) instead of 2.6 MB source. Source image is no longer served publicly.

### Security
- Added to `vercel.json` (applies on next deployment; **not yet deployed**):
  - `Content-Security-Policy` (default/script/style/font/img/media/connect/manifest/object/base/form/frame-ancestors; allows self, inline styles/scripts required by Vite boot/React/GSAP, Google Fonts, `*.supabase.co` REST/realtime).
  - `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Strict-Transport-Security` (2 years, includeSubDomains), `Cross-Origin-Opener-Policy: same-origin-allow-popups`.
  - Immutable long-term caching for `/assets/(.*)`.
- Live read-only anon RLS probes confirmed sensitive tables expose 0 rows (see baseline table).
- No `dangerouslySetInnerHTML`, no `innerHTML =`, no service_role key or hardcoded JWT in browser source (static contract test).
- **Not run:** `npm audit` / full-history secret scanner (no shell or registry audit tooling in this environment). Admin password rotation remains owner action.
- **Known rate-limit limitation in pending migration:** failed `place_order` / `track_order` calls raise exceptions, which roll back the `enforce_rate_limit` increment in the same transaction; successful calls and `check_coupon` invalid-return paths are limited. Documented for follow-up.

### SEO / domain configuration
- Retargeted canonical, Open Graph/Twitter URLs/images, Organization/WebSite JSON-LD (`index.html`), `public/sitemap.xml` and `public/robots.txt` to `https://at-silver.store/`.
- **DNS was NOT modified.** Exact Hostinger DNS records required (from Vercel domain config API):
  - Remove/replace existing `A @ → 2.57.91.91`.
  - Preferred (rank 1): `A @ → 216.198.79.1` and `A @ → 64.29.17.1` (or rank 2: `A @ → 76.76.21.21`).
  - `www` (in Vercel redirects to apex 308): `CNAME www → 9e3d560ac4d89c87.vercel-dns-017.com.` (preferred) or `cname.vercel-dns.com.`
  - Keep Hostinger nameservers; after DNS propagates, Vercel issues SSL automatically. Verify `https://at-silver.store` and `https://www.at-silver.store` redirect + certificate before announcing.
- Domain is **not operational** until the above is done; canonical now points at the intended official domain.

### Performance / quality
- Icon generation reduces browser/PWA icon payload from 2.6 MB source to resized PNGs; `favicon.ico` generated as PNG-in-ICO.
- Lazy chunks/Suspense unchanged; fonts already use `display=swap` + preconnect.
- **Not done:** ESLint (no shell/lockfile update tooling; would add dependency without install capability), Lighthouse/Core Web Vitals (no Lighthouse runtime), full admin bundle split, logo (`at-silver-logo.png` ~1.3 MB) optimization, product image WebP conversion.
- E2E automated suite not added (no Playwright runtime); browser inspector QA + 32 Node tests used instead.

## 3. Database migrations

Production was **not modified**. Read-only REST probes confirm all five pending migrations are still unapplied.

### Execution order
1. `supabase/migrations/202612260900_categories_coupons_audit.sql`
2. `supabase/migrations/202612270000_rate_limits_and_inventory.sql`
3. `supabase/migrations/202612270001_place_order_dedupe.sql`
4. `supabase/migrations/202612270002_order_lifecycle.sql`
5. `supabase/migrations/202612270003_rpc_rate_limits.sql`

Dependencies: 001 requires `enforce_rate_limit` + `inventory_movements` trigger from 000 and new coupon/category columns from 900; 002 requires `app.inventory_reason` support from 000; 003 requires 000 and extended coupon rules from 900/001.

### Before → after schema summary
- `categories`: + `name_en`, `description_ar`, `description_en`, `image_url`, `updated_at` (backfilled English names for 6 default ids).
- `coupons`: + `starts_at`, `max_discount_iqd`, `per_customer_limit`.
- `store_settings`: + `delivery_note text not null default ''`.
- New tables: `admin_activity_logs` (RLS admin-select only, triggers on products/orders/coupons/categories/store_settings), `rpc_rate_limits` (no anon/auth grants), `inventory_movements` (RLS admin-select, product stock trigger).
- `orders.status` check constraint replaced to include `returned`; BEFORE UPDATE transition trigger matching `ORDER_TRANSITIONS`; stock restore/re-reserve logic retained for cancel/return.
- Functions replaced: `log_admin_event`, `log_admin_activity`, `enforce_rate_limit`, `log_inventory_movement`, `place_order` (aggregates duplicate lines, validates UUID/quantity, deterministic locking, per-phone rate limit, all coupon rules incl. starts_at/max/per-customer/once-per-customer/min-order/free-shipping, inventory reason), `validate_order_status_transition`, `track_order_status`, `check_coupon` (rate limited), `track_order` (volatile, rate limited, includes items).
- No destructive statements (`drop table`, `truncate`, `delete from`, `drop column`) or non-idempotent `add column`/`create table`/`create index`/`drop policy|trigger|constraint` without guards; all `security definer` functions set `search_path=public,pg_temp`; grants/revokes verified by tests.

### Validation performed
- **Static contract tests (9, passed):** dependency order, required columns/tables/RLS, grants/revokes, balanced dollar-quotes, non-destructive/idempotent DDL, SQL transition matrix == `ORDER_TRANSITIONS`, rate-limit wrappers, `track_order` not stable.
- **Isolated DB execution: BLOCKED.** No shell/Postgres/supabase CLI or disposable Supabase project credentials exist in this environment; production execution is prohibited without owner approval. No SQL was executed against production.
- **Required staging test checklist before production:** apply all five in order on a disposable Supabase project/branch; verify `store_settings.delivery_note` save, coupon create/edit with `starts_at`, `max_discount_iqd`, `per_customer_limit`, category edit with description/image, activity log rows for admin actions only, inventory movement rows on stock change/cancel/return, `place_order` duplicate aggregation & rate limit, `check_coupon` & `track_order` rate limits, returned status transition + stock restore.

### Rollback strategy
- Take a Supabase backup/snapshot before applying.
- Migrations are additive and transactional; if a migration fails mid-file, Postgres rolls back the file.
- If rollback is required after a partial window: restore the pre-migration snapshot (safest, preserves data), or forward-fix. Manual object rollback (only if no `returned` orders exist): drop triggers `admin_activity_*`, `products_inventory_log`, `orders_status_transition`, `orders_status_history` then recreate previous `track_order_status`; restore previous `place_order`/`check_coupon`/`track_order` from `202612250001` / `202612230002`; drop new tables `admin_activity_logs`, `rpc_rate_limits`, `inventory_movements`; drop added columns only after exporting values. Do not drop columns before backup.

### Production application instructions (after approval)
1. Take backup/snapshot; run constraint-name check `select conname from pg_constraint where conrelid='public.orders'::regclass and contype='c';` (expect `orders_status_check`).
2. Apply the five SQL files in the order above via Supabase SQL editor or `supabase db push`.
3. Verify schema columns/tables/functions exist; run the staging checklist items read/write as appropriate in a maintenance window.
4. Deploy the matching frontend only after migrations succeed.

## 4. Verification executed in this mission

- `node --test tests/*.test.mjs`: **32 tests passed** (run inside preview build) — 10 commerce, 9 migration, 8 theme, 5 release-contract.
- `tsc -b`: passed; `vite build`: passed; preview republished.
- Browser QA (preview, phone + desktop):
  - Cart drawer: focus moves in, Tab trap (boundary wrap verified), Escape closes, focus restored to bag button, body scroll restored.
  - Checkout: 960×680 desktop / full-height phone, focus moves to name input, Tab trap, Escape closes dialog and restores scroll/focus.
  - Product modal: 1040×660 desktop, 876 px phone; focus enters, Tab trap, Escape closes and restores focus to opener; fullscreen viewer Escape closes only viewer, focus/aria labels updated; dvh fix verified.
  - Theme toggle persists, scroll progress tracks exact ratio, trust marquee animates, 25/25 images load, no horizontal overflow.
  - Admin dashboard (production, existing session, read-only): all 11 tabs render, Settings includes delivery_note, activity log shows pending-migration notice, categories/products/orders/customers/coupons/reports/security render, no console errors.
  - Responsive widths via same-origin iframes: **320, 375, 390, 768, 1024, 1280, 1440** — `scrollWidth == clientWidth`, zero horizontal overflow; nav collapses below 860 and shows as single-line flex ≥1024; header 67 px mobile / 79 px desktop.
- Not verified due authorization boundary: production writes (saving settings, creating coupons/categories, admin password change, placing a real order), CSP runtime headers (not deployed yet), domain HTTPS (DNS parked), fullscreen focus with a real mouse click (programmatic click timing limitation), demo-mode order success dialog (demo path opens WhatsApp and reports order not registered).

## 5. Files changed in candidate `ba2bed2`

- `src/hooks/useFocusTrap.ts` (new), `src/App.tsx`, `src/components/ProductModal.tsx`, `src/components/Checkout.tsx`, `src/styles.css`
- `vercel.json`, `index.html`, `public/robots.txt`, `public/sitemap.xml`, `package.json`
- `supabase/migrations/202612260900_categories_coupons_audit.sql`
- `scripts/build-icons.mjs` (new), `scripts/assets/at-silver-brown-leather.png` (new)
- `tests/migrations.test.mjs`, `tests/release-contract.test.mjs` (new)
- `docs/SUPABASE_SETUP.md`, `reports/PRODUCTION_RELEASE_MISSION.md` (this file)

## 6. Remaining blockers & exact owner approvals required

1. **Apply five pending Supabase migrations to production** — requires owner approval + pre-migration backup and staging validation. Without this, admin Settings save, coupon extended fields and category extended fields will fail in production against the current schema.
2. **Deploy candidate commit `ba2bed2` to Vercel production** — production currently runs `d28319a`; deployment requires explicit approval. After deploy, re-run production smoke test (including CSP headers and admin write checks).
3. **DNS cutover for `at-silver.store`** — owner/Hostinger account action using records in §2; then verify HTTPS/redirects.
4. **Rotate the admin account password** — owner action in admin **الأمان** tab / Supabase Auth; also consider removing unused `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` env keys (values already empty).
5. **Decide `show_prices`** — currently disabled in production; left unchanged per rules.
6. **Optional:** run npm audit/secret scan on a workstation; add ESLint/Playwright/Lighthouse; optimize 1.3 MB logo and product images.

## 7. Credential rotation checklist (owner)

- [ ] Sign in to admin with current credentials (do not share in chat).
- [ ] Open **الأمان** tab → set a new strong unique password (≥ 12 chars) → confirm.
- [ ] Verify logout/login with new password; confirm old password rejected.
- [ ] In Supabase Auth, review active sessions and revoke unknown/old sessions.
- [ ] Store new password only in a password manager; never in repo/chat.
- [ ] Confirm `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` Vercel env keys are empty or removed.
- [ ] Review Supabase/Vercel API tokens and rotate any ever pasted in chat.

## 8. Final decision

**CONDITIONAL GO** — all authorized release-engineering work is complete, build/tests pass, accessibility/security/SEO fixes and icon pipeline are in `ba2bed2`, and no critical code defect remains in the verified scope. Production GO is blocked by protected operations: five migrations not applied to production, candidate commit not yet deployed, admin write paths and real order placement not exercised on production, and the official domain DNS still parked/misconfigured.



---

## 9. FINAL PRODUCTION COMPLETION MISSION — 2026-12-25

Mode: read-only verification + autonomous completion of what is allowed; all protected operations held for explicit owner approval. Nothing in this section was executed against production.

### 9.1 Baseline verified in this mission

| Item | Verified state | Evidence |
|---|---|---|
| Repository | `main`, clean, synced with `origin/main` at `bceecc260da12e64abb878df2b57e7123d71c5c0` | `git_status`, `git_fetch` |
| CI on candidate SHA | 1 check passed (Vercel deployment completed) | `github_checks` on `bceecc2` |
| Production deployment | `dpl_GbzuyNorcSYPh8dbrBUnzki7dKZj`, READY, production alias `atsilver.vercel.app`, git SHA `d28319a` | Vercel `list_deployments` |
| Candidate preview | `dpl_FBYnEJvfXR7j6qXVhPdKHWFLtCif`, READY, `atsilver-aa9ir0k9m-zaid-e374.vercel.app`, SHA `bceecc2` | Vercel `list_deployments` |
| Build + tests on candidate | `publish_preview` succeeded at `bceecc2` (node --test 32 + `tsc -b` + `vite build`) | `publish_preview` result |
| Production schema | All five pending migrations **not applied**, no partial apply: `store_settings.delivery_note` 42703, `coupons.starts_at` 42703, `categories.name_en` 42703; `admin_activity_logs`, `inventory_movements`, `rpc_rate_limits` PGRST205 / 404 | Read-only REST probes from production page context |
| Production RLS (anon) | `orders`, `customers`, `coupons` return `[]`; `products` returns public rows | Same read-only probe |
| Production `store_settings` | columns: `announcement, delivery_fees, facebook_url, free_shipping_threshold, homepage_banners, id, instagram_url, logo_url, phone, show_prices, store_name, updated_at`; `show_prices = false` | Read-only REST probe |
| Production response headers | CSP absent (`null`); `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `COOP` absent; HSTS present | Production page fetch |
| Production HTML | official-domain markup (`at-silver.store`) **absent** (candidate only); theme boot present | Production page fetch |
| Official domain | `https://at-silver.store/` still Hostinger parked page (`A 2.57.91.91`) | `web_fetch` |
| Staging DB | **None exists** and no Supabase credential/CLI in this environment; migrations have never been executed anywhere | Environment limit |

### 9.2 Critical live finding — production schema/frontend mismatch (existing defect)

The frontend currently deployed in production (`d28319a`, feature introduced in `2135df0`) already writes columns that exist only in pending migration `202612260900`:

- `store_settings.delivery_note` — `src/App.tsx:2718`, sent on every settings save (`upsert store_settings`, `App.tsx:2724`).
- `coupons.starts_at`, `coupons.max_discount_iqd`, `coupons.per_customer_limit` — `src/App.tsx:2617–2622`, sent on coupon create/edit.
- `categories.name_en`, `description_ar`, `description_en` — `src/App.tsx:2490–2492`, sent on category create/edit.

Consequence today on production: saving store settings, creating/editing a coupon and editing a category fail with PostgREST `42703` / `PGRST204` and the raw error appears in the toast. Storefront browsing, cart and order placement are unaffected. Because of this, **202612260900 is overdue and the DB gate must be closed before (or at least with) the new deployment**.

### 9.3 Database gate — five migrations

Order, dependencies and object inventory (all idempotent/additive, dollar-quote balanced, guarded; static contract tests pass):

| # | File | Objects created | Rollback plan (only if needed; snapshot restore is the safest option) |
|---|---|---|---|
| 1 | `supabase/migrations/202612260900_categories_coupons_audit.sql` | `categories` +5 cols, `coupons` +3 cols, `store_settings.delivery_note`; table `admin_activity_logs` (+2 indexes, RLS admin-read, revoke anon, grant select authenticated); functions `log_admin_activity`, `log_admin_event`; triggers `admin_activity_products`, `admin_activity_orders`, `admin_activity_coupons`, `admin_activity_categories`, `admin_activity_store_settings` | Drop the five `admin_activity_*` triggers; `drop function public.log_admin_event(text,text,text,jsonb)` and `log_admin_activity()`; `drop table public.admin_activity_logs`; drop the added columns from `categories`/`coupons`/`store_settings` only after exporting values (they hold new admin data). |
| 2 | `supabase/migrations/202612270000_rate_limits_and_inventory.sql` | table `rpc_rate_limits` (no grants); table `inventory_movements` (+2 indexes, RLS admin-read, revoke anon, grant select authenticated); functions `enforce_rate_limit`, `log_inventory_movement`; trigger `products_inventory_log` on `products` | `drop trigger products_inventory_log on public.products`; `drop function public.log_inventory_movement()`; `drop function public.enforce_rate_limit(text,text,integer,integer)`; `drop table public.inventory_movements`, `drop table public.rpc_rate_limits` (log data is exportable first if needed). |
| 3 | `supabase/migrations/202612270001_place_order_dedupe.sql` | replaces `place_order(text,text,text,text,text,text,jsonb,text,boolean,text)` (revoke public, grant anon/authenticated) | Re-run `create or replace function public.place_order(...)` from `202612250001_coupon_once_per_customer.sql` (the previous version), keeping the same grants. |
| 4 | `supabase/migrations/202612270002_order_lifecycle.sql` | `orders_status_check` replaced to include `returned`; function `validate_order_status_transition`; trigger `orders_status_transition`; replaces `track_order_status()` | Only safe if no `returned` orders exist: `drop trigger orders_status_transition on public.orders`; `drop function public.validate_order_status_transition()`; restore previous `track_order_status()` from `202612200001_init.sql`; drop/re-add `orders_status_check` without `returned` (previous expression). |
| 5 | `supabase/migrations/202612270003_rpc_rate_limits.sql` | replaces `check_coupon(text,bigint,text)` and `track_order(text,text)` (revoke public, grant anon/authenticated) — rate-limited wrappers | Re-run the previous `check_coupon(text,bigint,text)` from `202612250001_coupon_once_per_customer.sql` and `track_order(text,text)` from `202612230002_customer_actions.sql`, keeping the same grants. |

Execution prerequisites (owner, after explicit approval):
1. Supabase Dashboard → Project `qkjdyblchfceelnroihe` → **Database → Backups**: confirm latest automatic backup (or take a manual snapshot / `pg_dump`) and note its time.
2. SQL Editor: run the constraint pre-check `select conname from pg_constraint where conrelid = 'public.orders'::regclass and contype = 'c';` (expect `orders_status_check`).
3. Paste and run the five files **in the order above**, one at a time, via SQL Editor or `supabase db push`. Files are transactional per file; a failure rolls back that file only.
4. Post-checks (read-only): the REST probes in §9.1 must flip to 200 (`store_settings.delivery_note`, `coupons.starts_at`, `categories.name_en`) and `admin_activity_logs`/`inventory_movements`/`rpc_rate_limits` must stop returning 404.
5. Functional checklist on the disposable staging project if one is created, or immediately after on production in a low-traffic window: save Settings (incl. `delivery_note`), create/edit a coupon with `starts_at`/`max_discount_iqd`/`per_customer_limit`, edit a category with `name_en`/description, verify `admin_activity_logs` rows only for admin actions, change stock and verify `inventory_movements`, place a test order (aggregation, rate limit), `check_coupon` and `track_order` rate limits, `returned` transition restores stock.

Staging: **blocked** — no disposable Supabase project, no CLI/shell. Static SQL tests are not a substitute for execution; the first real execution will be on production unless a staging project is provided.

### 9.4 Deployment gate

- Candidate: `bceecc2` (CI green, preview READY, build+tests pass). Production currently `d28319a`.
- **Not deployed** — requires owner approval. Recommended order: migrations first (because of §9.2), then `create_deployment` with `gitSource` GitHub `aldaeny/AT-Silver` `ref main` `sha bceecc2…`, `target production`.
- Post-deploy verification planned: production deployment SHA = `bceecc2`, CSP and all security headers present on `/` and `/admin`, no CSP violations or blocked resources in console, favicon brown-leather 64px, login/logout, admin saves (settings/coupon/category), storefront products/categories/cart/checkout smoke, RLS probes unchanged.

### 9.5 Domain / SSL gate — Hostinger DNS (owner action, not executed)

Records to set in Hostinger hPanel → Domains → `at-silver.store` → DNS / Nameservers (keep Hostinger nameservers `hermes.dns-parking.com`, `artemis.dns-parking.com`):

- Remove/replace the parking record `A @ → 2.57.91.91`.
- Preferred (Vercel rank 1): `A @ → 216.198.79.1` and `A @ → 64.29.17.1`; alternative (rank 2): `A @ → 76.76.21.21`.
- `CNAME www → 9e3d560ac4d89c87.vercel-dns-017.com.` (preferred) or `CNAME www → cname.vercel-dns.com.` (Vercel project already has `www.at-silver.store` → 308 redirect to apex).
- TTL default/Auto. Vercel issues the SSL certificate automatically once DNS resolves; `misconfigured` in Vercel domain config must become false.
- After propagation verify: `https://at-silver.store/` serves the store (not parked), valid certificate, `http://` → `https://`, `https://www.at-silver.store/` → 301/308 to apex with no loop, Hostinger parking page gone, sitemap/robots/canonical resolve on the official domain. **Not claimed until externally verified.**

### 9.6 Security / credentials

- Candidate headers (verified on preview, not yet on production): CSP (`default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; media-src 'self' https://*.supabase.co data: blob:; connect-src 'self' https://*.supabase.co wss://*.supabase.co; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'`), `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS, COOP, immutable `/assets/*` caching.
- Admin password: **not rotated** — owner action in admin **الأمان** tab (or Supabase Auth → user `info@at-silver.store` → Reset/Update password), then sign out/in and revoke other sessions in Supabase Auth → Users/Sessions. Never write the new password in repo/chat.
- Vercel env keys `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` are sensitive with empty values (comment "Seed finished; value cleared"); recommend deleting both keys from Production (Vercel dashboard, or via API if approved). `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (publishable) are expected public config; no service_role key in repo or frontend (contract test).
- Admin permissions / RLS after migrations: re-run anon probes (expect `[]` on sensitive tables, 200 on public products/categories/settings) and verify admin-only tables (`admin_activity_logs`, `inventory_movements`, `rpc_rate_limits`) are not readable by anon (revoked/RLS).

### 9.7 Controlled real commerce test — NOT executed (awaiting approval)

Planned after migrations + deploy: one order clearly labelled «طلب اختبار — AT SILVER» with a test phone/address (Baghdad), one low-price unit: open product, add to cart, change qty, submit customer data, place order through the storefront, confirm `orders`/`order_items` row in Supabase (via admin الطلبات tab), check totals/fees/stock decrement, tracking page with order number + phone, and confirm no duplicate order on repeated submit. No money collected; the test order remains in the DB and stock is reduced by one unit (restock or leave as test, owner decides).

### 9.8 `show_prices` impact analysis and recommendation

Current production value: `false` (prices hidden in the storefront).

Affected places (all verified in source):
- Product cards (`src/components/ProductCard.tsx:165`) and product modal (`ProductModal.tsx:330`) show «السعر عند الطلب» instead of price; discount badge hidden (`ProductCard.tsx:61`).
- Search suggestions (`SearchBox.tsx:215`), favorites share message (`App.tsx:5403`), cart drawer line prices (`App.tsx:1780`) and free-shipping progress hidden (`App.tsx:1809`), drawer note «سيتم تأكيد السعر النهائي…» (`App.tsx:1834`).
- Checkout: line prices hidden, summary shows «سيتم تأكيد السعر النهائي ورسوم التوصيل معك عبر واتساب», confirm button without total (`Checkout.tsx:350–377`).
- Order success dialog text/fee hidden (`App.tsx:2046–2057`); WhatsApp order message omits prices and totals (`App.tsx:1925–1983`).
- Storefront: price sorting options and price-range filter hidden (`App.tsx:1252`, `1323`); offers section hidden (`App.tsx:1548`); story copy changes (`App.tsx:1649`); Product JSON-LD omits `offers` (`ProductModal.tsx:132`).
- Account order history hides totals (`AccountView.tsx:640,702`).
- Admin: unaffected — admin always sees prices and can edit them (toggle description `App.tsx:4287`). Database: unaffected (`products.price_iqd`, `place_order`, coupons, delivery fees all keep working normally; the flag only gates display).
- Not affected: `index.html` static JSON-LD (Organization/WebSite only, no offers), migration functions, admin reports.

Recommendation: **enable it (`show_prices = true`)** if the listed prices are the real selling prices for direct COD ordering — showing prices is standard for a storefront with cart/checkout, gives the buyer a total before confirming, restores offers/price filters and product `Offer` structured data, and makes the checkout summary unambiguous. **Keep it `false`** only if the price is set per-order (silver weight/rate or WhatsApp negotiation), in which case hiding the total at checkout is intentional. No change made without owner decision.

### 9.9 Tests executed / not executable here

| Check | Result |
|---|---|
| `node --test tests/*.test.mjs` (32: 10 commerce, 9 migration contracts, 8 theme, 5 release contracts) | pass (inside candidate build) |
| `tsc -b`, `vite build`, icon pipeline | pass |
| GitHub CI on `bceecc2` | pass |
| Preview headers + CSP runtime, icon sizes/colors, responsive 320–1440, theme toggle, focus traps, modal sizes | pass (previous verification, unchanged candidate) |
| Production read-only probes (schema/RLS/headers/domain) | executed this mission (§9.1) |
| Real SQL execution (migrations) on staging/production | blocked (no DB tooling; owner approval) |
| Real order placement on production | not executed (owner approval) |
| Responsive/a11y re-check on production after deploy | pending deploy |
| Lighthouse / Core Web Vitals | unavailable (no Lighthouse runtime) |
| ESLint | unavailable (not installed, no shell) |
| Playwright E2E | unavailable (no runtime) |
| `npm audit` | unavailable (no shell/registry audit) |
| Domain/SSL verification | pending Hostinger DNS |

### 9.10 Status percentages (honest split)

| Dimension | % | Basis |
|---|---|---|
| Implemented (code in candidate `bceecc2`) | 100% | All authorized code work complete and pushed |
| Tested (available checks) | 100% of what runs here (32/32 tests, build, browser QA on preview) | DB execution/E2E/Lighthouse/ESLint/audit unavailable |
| Deployed to production | 0% of candidate (production still `d28319a`) | Approval gate |
| Production-verified (candidate) | 0% | Not deployed |
| Overall mission completion | ~50% | Engineering done; all five protected gates open |
| Production readiness | ~65% | Live storefront works on `d28319a`, but schema/frontend mismatch breaks admin saves, CSP/headers not live, domain parked, password unrotated, real order unverified |

### 9.11 Evidence links

- Candidate commits: `ba2bed2`, `4735749`, `bceecc2` on `origin/main`
- Candidate preview: https://atsilver-aa9ir0k9m-zaid-e374.vercel.app (`dpl_FBYnEJvfXR7j6qXVhPdKHWFLtCif`) — Vercel inspector: https://vercel.com/zaid-e374/at.silver/FBYnEJvfXR7j6qXVhPdKHWFLtCif
- Production deployment: `dpl_GbzuyNorcSYPh8dbrBUnzki7dKZj` → https://atsilver.vercel.app
- Migrations (at `bceecc2`): `supabase/migrations/202612260900_categories_coupons_audit.sql`, `202612270000_rate_limits_and_inventory.sql`, `202612270001_place_order_dedupe.sql`, `202612270002_order_lifecycle.sql`, `202612270003_rpc_rate_limits.sql`
- Vercel domain config: `at-silver.store` misconfigured (parked), recommended A `216.198.79.1` / `64.29.17.1`, CNAME `9e3d560ac4d89c87.vercel-dns-017.com.`

### 9.12 Owner approvals requested (all still pending)

1. Apply the five migrations to production Supabase (backup first) — **blocks everything else** because of §9.2.
2. Deploy `bceecc2` to Vercel Production via `create_deployment` (target production) after migrations verified.
3. `show_prices`: keep `false` or set `true`.
4. One clearly-labelled real test order on production after deploy.
5. Owner actions: Hostinger DNS records (§9.5), admin password rotation + session revocation (§9.6), delete `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` env keys.

### 9.13 Final decision

**NO-GO** for production launch closure at this time. The candidate is build-verified and CI-green, but the launch gates are not met: five migrations not applied (and a live schema/frontend mismatch is currently breaking admin saves in production), candidate not deployed, official domain still parked on Hostinger, admin password not rotated, and no controlled real order has been verified on production. Re-run after the approved migrations + deployment + DNS + rotation + real order test to reach GO.

Status of this report itself: written in the working tree on top of `bceecc2` as an uncommitted document update, so `origin/main` and the deployable SHA stay `bceecc2` until approval.


### 9.14 Owner decisions recorded (2026-12-25)

| Gate | Owner decision | Effect now |
|---|---|---|
| Five Supabase migrations on production | Approved in principle, **not now** | Not applied; DB gate stays open; nothing executed |
| Deploy `bceecc2` to Vercel Production | Approved **after migrations are confirmed** | Held; production stays on `d28319a` |
| `show_prices` | **Later** | Unchanged (`false`) in production |
| Controlled real test order | Approved, per the sequence **after migrations + deploy** | Not executed yet; held behind the migrations/deploy gates |

Planned test-order data (read-only selection from production, ready to use once gates close): product «سوار أطفال فضة» — SKU `AT-BR-108`, `price_iqd` 45,000, stock 5, id `fc5f6fe0-5400-4da4-87f7-ce1e65c4e594` — quantity 1, customer name «طلب اختبار — AT SILVER», test phone/address (Baghdad). After the order: verify `orders`/`order_items` rows, admin الطلبات display, correct price/delivery fee, stock 5 → 4, tracking with order number + phone, and no duplicate on repeat submit.

Resume sequence when the owner is ready: (1) backup → constraint pre-check → run the five SQL files in order → (2) I verify the schema probes flip to 200 → (3) I deploy `bceecc2` to production and verify SHA/headers/CSP/login/products/categories/cart/admin saves → (4) I place and verify the labelled test order → (5) final report with GO/NO-GO.


---

## 10. ATS-PROD-FINAL-001 — FINAL EXECUTION & PRODUCTION CLOSURE DIRECTIVE (2026-12-25)

الوضع: تدقيق وتجهيز كامل (قراءة فقط). لم يُنفَّذ أي إجراء إنتاجي محمي في هذه المهمة، ولا تعديل كود ولا إعداد إنتاجي. التغيير الوحيد: تحديث هذا التقرير (غير مُودَع عمداً ليبقى `origin/main` وSHA المعتمد `bceecc2` كما هما).

### 10.0 تدقيق ما قبل الترحيلات (المرحلة 1)

| بند التدقيق | النتيجة | الدليل |
|---|---|---|
| GitHub = SHA المعتمد | PASS — `origin/main` عند `bceecc260da12e64abb878df2b57e7123d71c5c0`، و`git fetch`: origin had nothing new | `git_status` / `git_fetch` |
| نظافة شجرة العمل | نظيفة عدا تحديث هذا التقرير (مقصود، غير مُودَع)؛ لا تغيير كود | `git_status` |
| CI | PASS — فحص Vercel ناجح على `bceecc2` (deployment completed) | `github_checks` |
| ملفات الترحيلات الخمسة | موجودة، قُرئت كاملة، بالترتيب الإلزامي | `supabase/migrations/` |
| الاعتماديات | 270001 يعتمد على `enforce_rate_limit` + `inventory_movements` (270000) وأعمدة coupons (900)؛ 270002 يعتمد على `app.inventory_reason` (270000)؛ 270003 يعتمد على 270000 وقواعد الكوبون (900/270001) — الترتيب المحدد صحيح | قراءة الملفات |
| توافق المخطط الحالي | القاعدة متسقة حتى آخر ترحيل مطبق (202612260001): `orders` (gift_wrap, gift_message, admin_note, coupon_code, subtotal/discount/delivery/total) و`product_reviews.admin_reply` و`coupons` (once_per_customer, min_order_iqd, usage_limit, used_count) و`products` (weight_g, size, compare_at_iqd) و`order_status_history` → كلها 200 | فحوص REST قراءة فقط |
| RPC القائمة | `check_coupon` (3 معاملات) → 200 `{valid:false,"كود الخصم غير صالح"}`؛ `track_order` (معاملان) → 400 P0001 «لم نعثر على طلب بهذه البيانات» (سلوك متوقع)؛ `place_order` قائمة ولم تُستدعَ عمداً | REST RPC probes |
| لا تطبيق جزئي/تعارض | الترحيلات الخمسة غير موجودة أصلاً (42703 / PGRST205) — لا أثر جزئي | REST probes |
| خطة تراجع | موثقة لكل ترحيل (§9.3) | هذا التقرير |
| خطة نسخ احتياطي/استعادة | حزمة جاهزة (§10.15)؛ التنفيذ على المالك | هذا التقرير |

### 10.1 نسبة الإنجاز الهندسي

**100%** من العمل الهندسي المصرّح به: الكود، البناء، الاختبارات المتاحة، التدقيق، التوثيق، وحزم التنفيذ. (لا يشمل ذلك العمليات الإنتاجية المحمية التي لم تُنفَّذ بعد.)

### 10.2 نسبة الجاهزية الإنتاجية

**~65%**. الموقع الإنتاجي يعمل للزوار على `d28319a` (133 منتجاً نشطاً، RLS سليمة للزائر)، لكن: حفظ الإعدادات/الكوبونات/التصنيفات في لوحة الإدارة يفشل حالياً لغياب أعمدة الترحيل 202612260900، الترويسات الأمنية غير منشورة، الدومين الرسمي موقوف، كلمة مرور المدير غير مدوّرة، ولا يوجد طلب حقيقي متحقق عليه. اكتمال المهمة الكلي ~**55%** (كل البوابات المحمية الست ما زالت مفتوحة).

### 10.3 SHA المنشور (الإنتاج)

`d28319af78c1b7f9e3b2cb4dd8607f57c26fd38b` عبر `dpl_GbzuyNorcSYPh8dbrBUnzki7dKZj` (production READY، alias `atsilver.vercel.app`).
المرشّح المعتمد `bceecc260da12e64abb878df2b57e7123d71c5c0` جاهز على المعاينة `dpl_FBYnEJvfXR7j6qXVhPdKHWFLtCif` (READY).

### 10.4 رابط الإنتاج

- https://atsilver.vercel.app (تحويل `www` → apex مضبوط في Vercel بـ 308).
- الموقع الرسمي `at-silver.store` مجهّز في Vercel (verified) لكن DNS ما زال عند Hostinger parking.

### 10.5 حالة قاعدة البيانات (Supabase production `qkjdyblchfceelnroihe`)

| فحص | النتيجة |
|---|---|
| `store_settings.delivery_note` | 400 / 42703 — غير موجود |
| `coupons.starts_at` / `max_discount_iqd` / `per_customer_limit` | 400 / 42703 — غير موجودة |
| `categories.name_en` / `description_ar` / `description_en` / `image_url` / `updated_at` | 400 / 42703 — غير موجودة |
| `admin_activity_logs` | 404 / PGRST205 — غير موجود |
| `inventory_movements` | 404 / PGRST205 — غير موجود |
| `rpc_rate_limits` | 404 / PGRST205 — غير موجود |
| الأساس المطبق (حتى 202612260001) | مطابق: أعمدة orders/product_reviews/coupons/products/order_status_history موجودة |
| RLS للزائر (anon) | `orders`, `customers`, `coupons`, `profiles`, `product_reviews`, `stock_alerts`, `customer_addresses`, `customer_carts` → 0 صفوف؛ `products` → 133؛ `store_settings` → صف واحد |
| `store_settings` | `show_prices=false`، `store_name=AT SILVER`، `delivery_fees` كلها 0 (بغداد 0)، `free_shipping_threshold=0`، `updated_at=2026-12-24T10:25:24.35Z` |
| منتج الاختبار | «سوار أطفال فضة» `AT-BR-108`، 45,000 د.ع، مخزون 5، نشط=True |
| لوحة الإدارة (جلسة المتصفح الحالية) | تفتح وتعمل قراءة فقط؛ «نظرة عامة»: 133 منتجاً نشطاً، 0 طلبات، 0 تقييمات مخفية |
| ترويسات الإنتاج | CSP = null؛ X-Content-Type-Options / X-Frame-Options / Referrer-Policy / Permissions-Policy / COOP = null؛ HSTS = موجود؛ HTML بلا الدومين الرسمي |
| ترويسات المعاينة `bceecc2` | CSP كامل + الترويسات الستة موجودة؛ 133 بطاقة منتج؛ 138 صورة بلا صور مكسورة؛ بلا تجاوز أفقي (430px)؛ HTML يتضمن `at-silver.store` |

### 10.6 حالة كل ترحيل

| # | الترحيل | حالة التطبيق على الإنتاج | التحقق |
|---|---|---|---|
| 1 | `202612260900_categories_coupons_audit.sql` | **NOT APPLIED** | اختبارات العقد الثابتة PASS؛ الفحص الحي: 42703/PGRST205 |
| 2 | `202612270000_rate_limits_and_inventory.sql` | **NOT APPLIED** | اختبارات العقد PASS؛ الجداول غير موجودة (404) |
| 3 | `202612270001_place_order_dedupe.sql` | **NOT APPLIED** | اختبارات العقد PASS؛ لم تُنفَّذ نسخة جديدة |
| 4 | `202612270002_order_lifecycle.sql` | **NOT APPLIED** | اختبارات العقد PASS؛ `returned` غير موجود (لا فحص مباشر للقيد قبل التنفيذ) |
| 5 | `202612270003_rpc_rate_limits.sql` | **NOT APPLIED** | اختبارات العقد PASS؛ `enforce_rate_limit`/`rpc_rate_limits` غير موجودة |

### 10.7 حالة النسخة الاحتياطية

**NOT TAKEN / NOT VERIFIED** — إجراء مالك (§10.15). قاعدة الإغلاق: لا يبدأ أي تنفيذ قبل وجود نسخة احتياطية قابلة للاستعادة.

### 10.8 نتائج الاختبارات (المرحلة 9)

| الاختبار | النتيجة | التفاصيل |
|---|---|---|
| TypeScript `tsc -b` | PASS | ضمن بناء المرشح `bceecc2` |
| Vite Production Build | PASS | ضمن بناء Vercel (dpl_FBYnEJ… READY) وبناء المعاينة |
| GitHub CI | PASS | فحص Vercel على `bceecc2` |
| Migration tests (9) | PASS | ضمن 32 اختبار `node --test` |
| Commerce tests (10) | PASS | ضمن 32 اختبار |
| Release contracts (5) + Theme (8) | PASS | ضمن 32 اختبار |
| Responsive | PASS (سابق على نفس المرشح 320–1440) | فحص هذه المهمة: 430px بلا تجاوز أفقي، 133 بطاقة |
| Accessibility | PASS (سابق على نفس المرشح) | focus traps/Escape/labels — لم تتغير الشيفرة |
| CSP | **PASS على المعاينة** / **BLOCKED على الإنتاج** | الإنتاج `d28319a` بلا CSP؛ المعاينة `bceecc2` تحمل CSP كامل |
| Security Headers | **PASS على المعاينة** / **BLOCKED على الإنتاج** | نفس السبب |
| RLS | PASS للزائر (إنتاج) | 8 جداول حساسة = 0 صفوف |
| RLS/Policies الجداول الجديدة | BLOCKED | تنتظر الترحيلات |
| Authentication | BLOCKED جزئياً | جلسة مدير قائمة ولوحة الإدارة تفتح؛ اختبار دخول/خروج جديد وتدوير كلمة المرور = إجراء مالك |
| Admin CRUD | BLOCKED | ينتظر الترحيلات + النشر (والكتابة محمية) |
| Real Order | NOT RUN | معتمد، مجدول بعد الترحيلات والنشر |
| Inventory | BLOCKED | ينتظر الترحيلات |
| Order Tracking | BLOCKED (جزئي PASS) | `track_order` الحالية تستجيب بالسلوك المتوقع؛ نسخة 270003 لم تُطبّق |
| ESLint | NOT RUN | غير متوفر في هذه البيئة |
| Playwright | NOT RUN | غير متوفر |
| Lighthouse | NOT RUN | غير متوفر |
| npm audit | NOT RUN | لا shell/سجل حزم |
| DNS | FAIL (بوابة مفتوحة) | `A at-silver.store → 2.57.91.91` (Hostinger parking)، NS Hostinger، `www CNAME → at-silver.store`، `https://at-silver.store` صفحة Parked |
| SSL | BLOCKED | شهادة Hostinger تعمل لصفحة parking فقط؛ شهادة Vercel للدومين تنتظر DNS |
| Migration SQL تنفيذ فعلي | BLOCKED | لا بيئة staging/أداة SQL؛ الترحيلات لم تُنفَّذ في أي مكان |

### 10.9 حالة DNS وSSL

- DNS الحالي (dns.google، وقت الفحص): `A at-silver.store → 2.57.91.91` (TTL 60)، `NS → artemis.dns-parking.com، hermes.dns-parking.com`، `CNAME www.at-silver.store → at-silver.store` (TTL 300).
- Vercel: `at-silver.store` verified=true، `www.at-silver.store` verified=true مع redirect 308 → apex، `atsilver.vercel.app` verified=true.
- SSL: صفحة Hostinger parking تُقدَّم عبر HTTPS بشهادة Hostinger؛ شهادة Vercel لا تصدر قبل توجيه DNS. **لا يُعلن نجاح الدومين قبل التحقق الخارجي بعد التغيير.**
- التغيير المطلوب في Hostinger hPanel → Domains → at-silver.store → DNS (يُنفَّذ بواسطة المالك):
  - حذف/استبدال `A @ → 2.57.91.91`.
  - `A @ → 216.198.79.1` و`A @ → 64.29.17.1` (الأفضل، رتبة 1 من Vercel) أو البديل `A @ → 76.76.21.21` (رتبة 2).
  - `CNAME www → 9e3d560ac4d89c87.vercel-dns-017.com.` (الأفضل) أو `cname.vercel-dns.com.` — مع إبقاء redirect www → apex (308) في Vercel.
  - إبقاء Nameservers على Hostinger.
- تحقق ما بعد الانتشار: `https://at-silver.store` يعرض المتجر (لا صفحة Parked)، شهادة صالحة، `http→https`، `www→apex` بلا حلقة تحويل، canonical/sitemap/robots على الدومين الرسمي، و`misconfigured=false` في Vercel.

### 10.10 حالة أمان المدير (المرحلة 6)

| فحص | الحالة |
|---|---|
| تدوير كلمة مرور المدير | PENDING — إجراء مالك (تبويب «الأمان» أو Supabase Auth → Reset/Update password)؛ لم تُغيَّر ولم تُطبع أي كلمة مرور |
| مفاتيح `SEED_ADMIN_*` | موجودة كقيمتين sensitive فارغتين على production (المعرّفان `AF6hrUeNwb04xEXK` و`BO8ikkneVzyUECFX`، تعليق «Seed finished; value cleared»)؛ لا توجد أداة حذف متغيرات في تكامل Vercel المتصل — الحذف من Vercel Dashboard → Settings → Environment Variables |
| مراجعة جلسات المصادقة | BLOCKED — تحتاج دخول Supabase Dashboard (Auth → Users/Sessions)؛ جلسة المدير الحالية في المتصفح تعمل |
| فحص أسرار المستودع | PASS — 9 تطابقات كلها توثيق/اختبارات/تعليقات placeholder؛ لا service_role ولا JWT ولا postgres URI ولا مفاتيح خاصة؛ لا ملفات `.env` (فقط `.env.example` غير سرّي) |
| متغيرات Vercel | `VITE_SUPABASE_URL` (plain) و`VITE_SUPABASE_ANON_KEY` (publishable) فقط — متوقع أن تكون عامة؛ لا مفاتيح سرية أخرى غير المفتاحين الفارغين |
| صلاحيات الإدارة (CRUD) | BLOCKED حتى الترحيلات + النشر |
| RLS للزائر | PASS — 8 جداول حساسة ترجع 0 صفوف، `products` 133، `store_settings` صف واحد |
| RLS/Policies للجداول الجديدة | BLOCKED — غير موجودة قبل الترحيلات |

### 10.11 نتائج اختبار الطلب الحقيقي (المرحلة 7)

**NOT RUN** — معتمد مسبقاً ومجدول بعد الترحيلات والنشر. البيانات المعتمدة: «سوار أطفال فضة» `AT-BR-108`، 45,000 د.ع، المخزون المتوقع 5، اسم الطلب «طلب اختبار — AT SILVER»، بغداد. ملاحظة: إعدادات التوصيل الحالية لبغداد = 0، لذا الإجمالي المتوقع للطلب = 45,000 د.ع مع رسوم توصيل 0. خطوات التحقق الاثنتا عشرة (فتح المنتج ← السلة ← الكمية/السعر ← البيانات ← إنشاء الطلب مرة واحدة ← orders ← order_items ← لوحة الإدارة ← المخزون 5→4 ← التتبع ← لا تكرار ← لا أخطاء) تُنفَّذ وتُسجَّل نتائجها بعد النشر.

### 10.12 `show_prices` — يبقى `false` بلا تغيير (المرحلة 8)

| المنطقة | الأثر عند الإخفاء (الحالي) |
|---|---|
| عرض المنتجات | «السعر عند الطلب» في بطاقات المنتجات والبحث والمفضلة ونافذة المنتج؛ شارة الخصم وقسم العروض وفرز/نطاق السعر مخفية؛ بيانات `Offer` في JSON-LD محذوفة |
| السلة | سعر كل سطر «السعر عند الطلب»، شريط الشحن المجاني مخفي، وملاحظة «سيتم تأكيد السعر النهائي ورسوم التوصيل…» |
| تفاصيل الطلب | نجاح الطلب يخفي الإجمالي/الرسوم ويقول «سيتصل بك فريق المتجر لتأكيد السعر…»؛ رسالة واتساب بلا أسعار؛ صفحة `/track` لا تعرض أسعاراً أصلاً (غير متأثرة)؛ سجل الطلبات في «حسابي» يخفي الإجماليات؛ تفاصيل الطلب والفاتورة في لوحة الإدارة تعرض الأسعار دائماً |
| لوحة الإدارة | غير متأثرة — الإدارة ترى الأسعار وتعدّلها دائماً |
| إتمام الطلب | أسعار السطور مخفية، الملخص يعرض ملاحظة السعر، زر التأكيد بلا إجمالي؛ الخصم ورسوم التوصيل تُحسب في الخادم بشكل طبيعي؛ قاعدة البيانات غير متأثرة |

أي تغيير مستقبلي يحتاج قراراً منفصلاً من المالك.

### 10.13 المشاكل المتبقية (مرتبة)

1. الترحيلات الخمسة غير مطبقة → حفظ الإعدادات والكوبونات والتصنيفات في لوحة الإنتاج معطّل الآن (أعلى أولوية).
2. لا نسخة احتياطية متحقق من استعادتها قبل التنفيذ.
3. الإنتاج ما زال على `d28319a` (بلا CSP/ترويسات أمنية، أيقونات قديمة، HTML بلا دومين رسمي).
4. DNS موقوف على Hostinger parking → لا دومين رسمي ولا شهادة Vercel ولا تحويل www→apex فعلي.
5. كلمة مرور المدير غير مدوّرة، ومفتاحا `SEED_ADMIN_*` الفارغان ما زالا موجودين.
6. لا طلب حقيقي متحقق عليه بعد.
7. أدوات غير متاحة في هذه البيئة: Lighthouse، ESLint، Playwright، npm audit، ولا بيئة staging/SQL.
8. إعداد `delivery_fees` كلها 0 حالياً (ليس عائقاً تقنياً، لكنه يؤثر على إجماليات الطلبات — قرار مالك).

### 10.14 الروابط والأدلة

- المرشّح: `bceecc260da12e64abb878df2b57e7123d71c5c0` (متزامن مع GitHub؛ CI ناجح) — المعاينة: https://atsilver-aa9ir0k9m-zaid-e374.vercel.app — Vercel: https://vercel.com/zaid-e374/at.silver/FBYnEJvfXR7j6qXVhPdKHWFLtCif
- الإنتاج: `dpl_GbzuyNorcSYPh8dbrBUnzki7dKZj` → https://atsilver.vercel.app
- فحوص قاعدة البيانات الحية: REST probes على `https://qkjdyblchfceelnroihe.supabase.co/rest/v1/` (نتائج 42703/PGRST205/RLS أعلاه)
- سجل DNS: https://dns.google/resolve?name=at-silver.store&type=A (نتيجة `2.57.91.91`) و`type=NS` و`www…type=CNAME`
- الدومين الحالي: https://at-silver.store (صفحة Hostinger Parked)
- سكربت تحقق ما بعد الترحيل: `/scratchpad/verify-release-schema.sql`
- ملفات الترحيلات (على `bceecc2`):
  - https://github.com/aldaeny/AT-Silver/blob/bceecc260da12e64abb878df2b57e7123d71c5c0/supabase/migrations/202612260900_categories_coupons_audit.sql
  - https://github.com/aldaeny/AT-Silver/blob/bceecc260da12e64abb878df2b57e7123d71c5c0/supabase/migrations/202612270000_rate_limits_and_inventory.sql
  - https://github.com/aldaeny/AT-Silver/blob/bceecc260da12e64abb878df2b57e7123d71c5c0/supabase/migrations/202612270001_place_order_dedupe.sql
  - https://github.com/aldaeny/AT-Silver/blob/bceecc260da12e64abb878df2b57e7123d71c5c0/supabase/migrations/202612270002_order_lifecycle.sql
  - https://github.com/aldaeny/AT-Silver/blob/bceecc260da12e64abb878df2b57e7123d71c5c0/supabase/migrations/202612270003_rpc_rate_limits.sql

### 10.15 حزمة تنفيذ المالك — بوابة قاعدة البيانات (المرحلة 2)

**أ. النسخة الاحتياطية والتحقق منها (إلزامي قبل أي تنفيذ):**
1. Supabase Dashboard → المشروع `qkjdyblchfceelnroihe` → **Database → Backups**: تأكدي من وجود أحدث نسخة يومية وتاريخها. إن لم تظهر نسخة قابلة للاستعادة، أنشئي نسخة يدوية فوراً (pg_dump من حاسبة) ولا تبدأي التنفيذ.
2. نسخة يدوية (اختيارية/Fallback): Dashboard → **Connect** → انسخي *Session pooler* connection string، ثم على حاسبك: `pg_dump "<connection-string>" -Fc -f at-silver-pre-migrations.dump` (لا تضعي كلمة المرور في أي ملف أو محادثة).
3. **التحقق من الاستعادة:** استعيدي النسخة إلى مشروع Supabase تجريبي مؤقت أو قاعدة محلية (`pg_restore -d <test-db> at-silver-pre-migrations.dump --no-owner`) وتأكدي من وجود جدولي `products` و`orders` وبقية الجداول. لا تنفيذ بدون استعادة ناجحة.
4. فحص ما قبل التنفيذ في SQL Editor: `select conname from pg_constraint where conrelid='public.orders'::regclass and contype='c';` (المتوقع `orders_status_check`) و`select count(*) from public.products;` (المتوقع 133) و`select count(*) from public.orders;`.

**ب. الترتيب الإلزامي والتأثير والمخاطر:**

| # | الملف | التأثير | المخاطر |
|---|---|---|---|
| 1 | 202612260900 | أعمدة جديدة (categories×5 مع تعبئة أسماء إنجليزية للتصنيفات الستة، coupons×3، store_settings.delivery_note) + جدول `admin_activity_logs` + فهارسه + RLS + triggers `admin_activity_*` على 5 جداول + `log_admin_event` | إضافة فقط؛ trigger السجل يتجاهل غير المدير؛ يضيف كتابة سجل مع كل تعديل إداري |
| 2 | 202612270000 | جدول `rpc_rate_limits` (بلا صلاحيات) + `enforce_rate_limit` + جدول `inventory_movements` + trigger `products_inventory_log` على `products` | سجل حركة يبدأ من لحظة التطبيق؛ كتابة صف لكل تغيّر كمية |
| 3 | 202612270001 | استبدال `place_order` (تجميع الأسطر المكررة، تحقق UUID/الكمية، قفل مرتب، حد معدل 10/600ث، قواعد الكوبون الكاملة، سبب حركة المخزون) | الملف يبدأ بـ `drop function` ثم `create` — يُنفَّذ كملف واحد؛ حد المعدل قد يرفض محاولات كثيرة |
| 4 | 202612270002 | `orders_status_check` تشمل `returned` + trigger `orders_status_transition` (مصفوفة انتقالات صارمة) + `track_order_status` مع إرجاع/إعادة حجز المخزون | أي تغيير حالة مباشر خارج المصفوفة سيرفض؛ الإرجاع الآمن فقط من shipped/delivered |
| 5 | 202612270003 | استبدال `check_coupon` و`track_order` (حد معدل 60/300ث و20/300ث، وإرجاع `items` في `track_order`) | يعتمد على 270000؛ استدعاءات المتصفح الزائدة تُرفض مؤقتاً |

**ج. خطوات التنفيذ:** SQL Editor ← نسخة احتياطية محققة ← فحص القيد ← الملفات 1→5 واحداً واحداً (أو `supabase db push` إن توفر CLI على حاسب) ← تشغيل `/scratchpad/verify-release-schema.sql` ← إخباري بالنتيجة.

**د. فحوص ما بعد كل ترحيل:**
- بعد 1: `select delivery_note from public.store_settings;` + `select name_en from public.categories limit 1;` + `select to_regclass('public.admin_activity_logs');`
- بعد 2: `select to_regclass('public.rpc_rate_limits'), to_regclass('public.inventory_movements');` + `select public.enforce_rate_limit('probe','probe',5,60);` (استدعاء مباشر في SQL Editor فقط)
- بعد 3: `select proname, pg_get_function_identity_arguments(oid) from pg_proc where proname='place_order';` (يجب أن يظهر توقيع واحد بالمعاملات العشرة)
- بعد 4: `select pg_get_constraintdef(oid) from pg_constraint where conname='orders_status_check';` (يتضمن `returned`) + `select tgname from pg_trigger where tgrelid='public.orders'::regclass;` (orders_status_transition + orders_status_history)
- بعد 5: `select proname from pg_proc where proname in ('check_coupon','track_order');`
- بعد الخمسة: سكربت التحقق الشامل — أي FAIL يوقف النشر.

**هـ. خطة التراجع:** تفصيلية لكل ترحيل في §9.3؛ الخيار الأضمن دائماً: استعادة النسخة الاحتياطية (تحفظ البيانات). لا حذف أعمدة قبل تصدير قيمها.

### 10.16 خطة نشر `bceecc2` والتحقق (المرحلة 4 — تُنفَّذ تلقائياً بعد إشعار إتمام الترحيلات، بالموافقة القائمة)

1. التحقق من المخطط (REST + نتائج سكربت التحقق) — أي فحص حرج فاشل يوقف النشر.
2. `create_deployment` (gitSource: github `aldaeny/AT-Silver`، ref `main`، sha `bceecc260…`، target `production`).
3. التحقق: حالة deployment = READY، Production SHA = `bceecc2`، الترويسات + CSP على `atsilver.vercel.app` و`/admin`، `/favicon.png` (64px بني)، المنتجات والتصنيفات، تسجيل الدخول، لوحة الإدارة قراءةً، وكتابة محدودة (حفظ الإعدادات بقيمها الحالية + `admin_note` على طلب الاختبار لاحقاً).
4. **خطة Rollback النشر:** إعادة ترويج/نشر `dpl_GbzuyNorcSYPh8dbrBUnzki7dKZj` (`d28319a`) فوراً — متوافق مع المخطط الجديد (الترحيلات إضافية)، ثم تقرير. لا حاجة لأي تراجع قاعدة بيانات عند تراجع النشر وحده.
5. ثم اختبار الطلب الحقيقي (§10.11) وتوثيق نتائجه.

### 10.17 القرار النهائي (المرحلة 14)

**NO-GO** — لا يمكن إصدار GO قبل تحقق شروط الإغلاق (§13 من الأمر). المتبقي كله إما إجراءات مالك (نسخة احتياطية + تشغيل الترحيلات الخمسة، DNS في Hostinger، تدوير كلمة مرور المدير، حذف مفتاحي SEED الفارغين) أو خطوات أوتوماتيكية مني بعد الترحيلات (نشر `bceecc2`، التحقق الشامل، الطلب التجريبي). لا ثغرة حرجة معروفة في الشيفرة المرشحة، لكن لا يُعلن إطلاق إنتاجي متحقق قبل إتمام ما سبق.


---

## 11. محاولة التحقق من ترحيلات قاعدة البيانات بعد إشعار المالك (2026-12-24T22:18Z)

السياق: أبلغ المالك (عبر خيار النموذج) «نعم — نفّذتها الآن، تحقق وابدأ النشر».

### نتيجة الفحص الحي (فحصان متتاليان بفاصل زمني، قراءة فقط)

| الفحص على `qkjdyblchfceelnroihe.supabase.co` | النتيجة |
|---|---|
| `store_settings.delivery_note` | 400 / 42703 — العمود غير موجود |
| `coupons.starts_at` / `max_discount_iqd` / `per_customer_limit` | 400 / 42703 — الأعمدة غير موجودة |
| `categories.name_en` | 400 / 42703 — العمود غير موجود |
| `admin_activity_logs` | 404 / PGRST205 — الجدول غير موجود في schema cache |
| `inventory_movements` | 404 / PGRST205 — الجدول غير موجود في schema cache |
| `rpc_rate_limits` | 404 / PGRST205 — الجدول غير موجود في schema cache |
| `check_coupon` RPC | 200 — يعمل بالنسخة القديمة (بلا حدود معدل) |
| RLS للزائر (8 جداول حساسة) | 0 صفوف — كما هو |
| منتج الاختبار `AT-BR-108` | المخزون ما زال 5، السعر 45,000 — لم يتغير شيء |
| ترويسات الإنتاج | بلا تغيير (لا CSP) — الإنتاج ما زال `d28319a` |

### الإجراء المتخذ

- **لم يُنفَّذ النشر** التزاماً بقاعدة البوابة: «لا تنتقل للنشر إذا فشل أي فحص حرج». لم يُغيَّر أي شيء في الإنتاج (لا قاعدة بيانات، لا نشر، لا إعدادات).
- لم تُطلب موافقة جديدة (الموافقات قائمة)؛ العائق تنفيذي: الترحيلات لا تظهر على مشروع الإنتاج.

### التشخيص المطلوب من المالك

1. تأكيد أن المشروع المفتوح في Supabase Dashboard هو `qkjdyblchfceelnroihe` (نفس المشروع المرتبط بمتغيرات Vercel).
2. تشغيل هذا الاستعلام في SQL Editor لمشروع `qkjdyblchfceelnroihe`:
   `select (select count(*) from information_schema.columns where table_schema='public' and table_name='store_settings' and column_name='delivery_note') as delivery_note_col, to_regclass('public.admin_activity_logs') as admin_activity_logs, to_regclass('public.inventory_movements') as inventory_movements, to_regclass('public.rpc_rate_limits') as rpc_rate_limits;`
3. إن ظهرت الكائنات في SQL Editor لكن REST ما زال 404/42703 → تحديث schema cache عبر: `notify pgrst, 'reload schema';` ثم إعادة الفحص.
4. إن لم تظهر → أحد الملفات الخمسة لم يُنفَّذ أو فشل؛ تُقرأ نتيجة الخطأ أسفل محرر SQL وتُعاد الملفات بالترتيب 202612260900 → 202612270000 → 202612270001 → 202612270002 → 202612270003 (أو يُشغَّل `/scratchpad/verify-release-schema.sql` كاملاً وتُرسل نتيجة `total_fails`).
