# AT SILVER — DEPLOYMENT GUIDE

## Environments

| Environment | URL | Source |
|---|---|---|
| Production (Vercel) | https://atsilver.vercel.app | `main` branch via manual production deployment |
| Custom domain (pending DNS) | https://at-silver.store | Apex domain attached to Vercel |
| FreeMilk private preview | https://at-silver-krd0--preview.freemilk.app | Current workspace build |

## Build

```bash
npm install
npm run build   # runs unit tests (node --test), tsc -b, vite build
npm run test    # unit tests only
npm run typecheck
```

## Environment variables (Vercel → Project → Settings → Environment Variables)

| Key | Scope | Notes |
|---|---|---|
| `VITE_SUPABASE_URL` | Production + Preview | Supabase project URL (public) |
| `VITE_SUPABASE_ANON_KEY` | Production + Preview | Publishable/anon key (public) |

Never add a Supabase service_role key or database password to Vite variables.

## Production deployment checklist (requires owner approval)

1. Confirm Git tree clean and tests/build pass.
2. If DB migrations are included, apply them first (see `docs/SUPABASE_SETUP.md`); current pending: `202612260900_categories_coupons_audit.sql`, `202612270000_rate_limits_and_inventory.sql`, `202612270001_place_order_dedupe.sql`, `202612270002_order_lifecycle.sql`, `202612270003_rpc_rate_limits.sql`.
3. Push the approved commit to `main` (currently blocked by mission rule until approval).
4. Create/deploy production from `main`; verify deployment state is READY and its commit SHA matches the approved commit.
5. Smoke check: storefront, product modal, admin login, price visibility toggle, test order + tracking (and clean up test data).

## Custom domain (pending owner action)

At the Hostinger account that owns `at-silver.store` (DNS managed by Hostinger parking nameservers):

- Change **A** record for `@` from `2.57.91.91` to `76.76.21.21`.
- Keep existing MX / SPF records.
- `www` is already a CNAME to `at-silver.store`; Vercel redirects `www` to the apex.
- After propagation, update canonical/OG/Twitter/sitemap/robots URLs currently pointing to `atsilver.vercel.app` to `https://at-silver.store`.

## Rollback

- Vercel supports promoting a previous READY production deployment.
- Database migrations are forward-only; rollback requires a new forward migration (do not edit applied migrations).
