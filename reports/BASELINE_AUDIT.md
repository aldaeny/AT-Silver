# AT SILVER — BASELINE AUDIT

Date: 2026-12-24 (engineering hardening mission)
Repository: `aldaeny/AT-Silver` (branch `main`), product root in FreeMilk workspace.
Production website: `https://atsilver.vercel.app` (Vercel project `at.silver`).

## Verified baseline

| Item | Evidence | Status |
|---|---|---|
| Git working tree | `git status` before edits: clean on `main`, no uncommitted user changes | Verified |
| Latest commit before mission | `bc885db Add admin price visibility toggle and quick price editing` | Verified |
| Stack | Vite 6 + React 18 + TypeScript 5.6, GSAP 3.15, Lenis 1.3, lucide-react, @supabase/supabase-js 2.57 | Verified from `package.json` |
| Lockfile | `package-lock.json` present | Verified |
| Scripts before mission | `dev`, `build` (`tsc -b && vite build`), `preview` | Verified |
| Source layout | `src/App.tsx` (~4.4k lines), 14 components, 2 hooks, `src/lib` (motion, supabase), static data/content files | Verified |
| Supabase migrations | 22 files in `supabase/migrations/` (latest `202612260001_show_prices_toggle.sql`) | Verified |
| Vercel routing | `vercel.json` rewrites `/admin`, `/favorites`, `/policies`, `/compare`, `/faq`, `/account`, `/track`, `/size-guide` to `/index.html` | Verified |
| Environment variables in source | Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`; no service_role usage in browser code | Verified by search |
| Secrets in repo | No admin password / service role key / DB password committed in `src` | Verified by search |
| Tests / CI | No test runner, no CI workflow before mission | Verified (missing) |
| Docs | `README.md`, `SETUP.md` exist; no `/reports` or `/docs` folders before mission | Verified |

## Existing architecture

- Single-page React application. `src/App.tsx` contains the storefront shell, cart/checkout orchestration, account/favorites/tracking views, and the full admin dashboard (`Admin`, `OrderTable`, `StockQuickEdit`, etc.).
- Supabase is optional: if env vars are missing, the storefront runs a clearly-labelled demo catalog (`demoProducts`). Production build has env vars set, so production reads real products from Supabase.
- Styling: one large `src/styles.css` (~7.6k lines) with the AT SILVER ivory/charcoal design system and responsive rules.
- Motion: GSAP + ScrollTrigger + Lenis via `src/lib/motion.ts`, IntroOverlay/Reveal components, reduced-motion checks.
- Business data: live Supabase project (`at-silver-store`), 133 active products at last verified count (Instagram grid + highlights, minus one removed off-topic item), real schema with RLS, storage bucket `product-images`, and functions for orders/coupons/tracking/customer actions.

## Existing defects / risks found in baseline inspection

1. **Critical (integrity/UX):** no database-level order status transition guard; admin UI allowed arbitrary status changes (including reopening terminal states).
2. **High (commerce integrity):** `place_order` checked each cart line separately; duplicate product IDs in the same cart bypassed aggregated stock validation (constraint rollback prevented oversell, but error was opaque and locking order was unspecified).
3. **High (price visibility):** price hiding was a code constant (`HIDE_PRICES`) rather than admin-controlled. (Fixed in commit `bc885db` before this mission; now DB-backed `store_settings.show_prices`.)
4. **Medium:** requirement list asks for `pending` and `returned` statuses; existing platform uses `new` for pending and had no `returned` status.
5. **Medium:** validation regex for Iraqi phone numbers and WhatsApp normalization was duplicated across 6 files.
6. **Medium:** missing SEO assets: canonical, OG/Twitter URL metadata, sitemap, structured data, branded 404.
7. **Medium:** no automated tests, no CI, no Lighthouse/accessibility measurements.
8. **Medium:** admin dashboard lacked dedicated Customers, Reports, Security sections (now added in this mission) and still lacks a Categories manager.
9. **Low/Medium:** no server-side rate limiting for public RPCs (`check_coupon`, `track_order`, `place_order`).
10. **Low:** README still describes demo-era assumptions and is not an operational guide.

## Database dependencies / environment assumptions

- Live Supabase project URL and publishable key are configured in Vercel (production + preview targets); values are public client credentials and are not repeated here.
- Admin access uses Supabase Auth email/password and `profiles.role = 'admin'` (verified in a prior session via REST: login succeeded and profile role returned `admin`).
- Production orders are currently empty; product catalog loaded from `products`; `store_settings.show_prices = false` at mission start.
- Custom domain `at-silver.store` is attached and verified on Vercel (`www` 308 → apex), but public DNS still points to `2.57.91.91` at Hostinger's parking nameservers; owner action required.

## Unknowns requiring external verification

- True production Lighthouse/Core Web Vitals and accessibility scores.
- End-to-end browser automation on real devices/browsers across all breakpoints.
- Backup/PITR status and SMTP configuration of the Supabase project.
- Courier/COD business rules and final delivery fees.
- Whether the owner has approved deletion/rotation of the previously shared admin password (recommended via the new Security tab).
