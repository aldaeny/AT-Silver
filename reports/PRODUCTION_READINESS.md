# AT SILVER — PRODUCTION READINESS

## Verified configuration

| Item | Status | Evidence |
|---|---|---|
| GitHub remote | Verified | `origin = https://github.com/aldaeny/AT-Silver` |
| Vercel project | Verified previously | `prj_ElcZGlWAht6w0Y0SWD1As8T8Yjjp` (`at.silver`), team `team_W8lMI3zdfMaOzq8MuvkP2aYB` |
| Production branch | Verified previously | `main`; production deployments created manually from GitHub source |
| Latest known production deployment before mission | READY | commit `bc885db` deployed; site `https://atsilver.vercel.app` |
| Environment variables | Verified previously | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` set for production/preview (public values); `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD` cleared |
| Supabase project | Live and read-verified | 133 active products, settings row readable, `show_prices = false` currently, orders empty after test cleanup |
| Custom domains on Vercel | Verified previously | `at-silver.store` and `www.at-silver.store` attached, verified; `www` 308 → apex |
| Public DNS | **Pending owner action** | `at-silver.store` A = `2.57.91.91` (Hostinger parking). Must change A `@` → `76.76.21.21`, keep MX/SPF |
| HTTPS | Verified previously on `atsilver.vercel.app` and Vercel domain config | — |
| SPA routing | Verified | Known routes rewritten in `vercel.json`; branded 404 page added at `public/404.html` |

## Changes in this mission — deployment status

- Code, tests, migrations, SEO files and documentation are committed locally on `main` (see final report for commit SHA).
- **Not pushed and not deployed** (mission rule: deployment requires explicit owner approval).
- **Prepared migrations not applied** to production:
  - `202612260900_categories_coupons_audit.sql`
  - `202612270000_rate_limits_and_inventory.sql`
  - `202612270001_place_order_dedupe.sql`
  - `202612270002_order_lifecycle.sql`
  - `202612270003_rpc_rate_limits.sql`
- Frontend includes the `returned` status option in the admin UI; applying `202612270002` is required before deploying this frontend, otherwise selecting مرتجع will be rejected by the current DB check constraint.

## Approval / deployment sequence recommended

1. Owner approves migration changes and (recommended) tests them on a disposable Supabase project.
2. Apply `202612270001` and `202612270002` in order.
3. Owner approves production deployment; push `main` to GitHub.
4. Create Vercel production deployment from `main`; verify READY and commit SHA matches.
5. Post-deploy smoke checks: storefront loads real products, admin login, place a test order via RPC and clean up, tracking works, prices visibility toggle works.
6. Change DNS A record at Hostinger; verify `https://at-silver.store` and `www` redirect; update canonical/OG/sitemap URLs from `atsilver.vercel.app` to `at-silver.store` and redeploy.

## Monitoring / operations

- No external error monitoring (Sentry etc.) configured; recommendations are in `docs/OPERATIONS_GUIDE.md`.
- No automated CI workflow; unit tests + typecheck + build are wired into `npm run build` so Vercel builds fail if tests/TS break.
