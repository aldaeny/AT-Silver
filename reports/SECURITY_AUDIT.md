# AT SILVER — SECURITY AUDIT

## Scope and method

- Static inspection of migrations, source code, environment usage and Vercel/Supabase configuration available in the workspace.
- Read-only live checks from previous sessions (admin login + profile role, order RPC flow, product reads) are cited; no production database changes or deployments were made in this mission.
- No secret values are reproduced in this report.

## Verified controls

| Control | Evidence | Status |
|---|---|---|
| Admin authorization stored in DB | `is_store_admin()` checks `profiles.role = 'admin'`; live REST admin login returned role `admin` and admin RLS operations succeeded previously | Verified |
| Admin routes are not security boundary | Writes/reads are guarded by RLS policies and function checks (`is_store_admin()`) | Verified (code) |
| No service-role key in browser | Only `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` referenced in `src` | Verified |
| No secrets committed | Search of `src` for passwords/service_role found none; admin password is not in the repo | Verified |
| SQL functions use fixed search_path | `security definer` functions declare `set search_path=public,pg_temp` | Verified (grep of migrations) |
| Customer-owned rows isolated | favorites / customer_carts / customer_addresses policies use `auth.uid()`; customer order RPCs verify phone/email ownership | Verified (code); per-user live isolation test not executed |
| Tracking privacy | `track_order` returns number/status/history/items only after matching order number + phone; no address/name | Verified (code + prior live call) |
| Storage writes restricted | `product-images` insert/update/delete policies require `is_store_admin()`; bucket public read | Verified (code) |
| XSS basics | No `dangerouslySetInnerHTML`, no `eval`; React escaping used throughout | Verified (search) |
| Secrets in Git history | Reviewed current tree only; earlier commits not exhaustively scanned with a secret scanner | Partially verified |

## Findings and risk

| # | Severity | Finding | Status |
|---|---|---|---|
| 0 | Medium | **Administrative audit trail** was missing. Prepared migration `202612260900` adds `admin_activity_logs` (admin-read RLS only, no update/delete grants) with triggers for products/orders/coupons/categories/store_settings and PII-key scrubbing. **Not applied yet.** | Prepared, not applied |
| 1 | High | **No server-side rate limiting** on public RPCs originally. Prepared migration `202612270000` adds `enforce_rate_limit` and `202612270003` wraps `check_coupon`/`track_order`; `202612270001` adds a per-phone limit to `place_order`. **Not yet applied to production**, so live endpoints remain unlimited until approval. | Prepared, not applied |
| 2 | Medium | **Admin password hygiene:** the current admin credential was shared in chat previously and has not been rotated. A Security tab (authenticated password change via Supabase Auth) was added so the owner can rotate it. | Mitigation added; rotation is owner action |
| 3 | Medium | Order status transitions were not enforced in DB; admin API could set arbitrary status. Prepared migration adds a BEFORE UPDATE trigger. | Prepared, not applied |
| 4 | Medium | `place_order` accepted duplicate product IDs; fixed via prepared aggregation migration and deterministic locking. | Prepared, not applied |
| 5 | Low | Sensitive Vercel env vars `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` from the one-time catalog import were cleared in a prior turn (values now empty) but the keys remain in project settings. | Cleared; keys may be deleted by owner |
| 6 | Low | Supabase built-in email provider is used for customer/admin auth; SMTP deliverability and email confirmation settings were not verified. | Unknown / external |
| 7 | Low | `robots.txt` disallows `/admin`, `/account` but this is not access control; actual protection is Auth + RLS. | Informational |
| 8 | Low | Content Security Policy / security headers are not configured in `vercel.json`. | Recommended enhancement |
| 9 | Info | `place_order`, `track_order`, `check_coupon` are `security definer`, executable by `anon` — required for guest COD checkout, with validation inside each function. | Accepted design |
| 10 | Info | No CSRF-specific token is used; Supabase JWT is sent via its SDK from the SPA. Admin state-changing operations rely on authenticated JWT + RLS. Risk is limited to same-origin SPA usage. | Accepted |

## Recommendations (priority order)

1. Rotate the admin password from the new **الأمان** tab and store it in a password manager.
2. Add rate limiting in Postgres for `check_coupon` and `track_order` (e.g., attempt table keyed by IP/phone/code with a short window), applied via forward migration after approval.
3. Apply pending migrations (`202612270001`, `202612270002`) after disposable-DB testing.
4. Add security headers (CSP, X-Content-Type-Options, Referrer-Policy, frame-ancestors) via `vercel.json` after testing Vite/Supabase/Instagram image compatibility.
5. Run a secret scanner across full Git history before wider promotion.
