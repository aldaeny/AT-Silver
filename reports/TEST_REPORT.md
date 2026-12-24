# AT SILVER — TEST REPORT

## Executed checks (this mission)

| Check | Command / method | Result |
|---|---|---|
| Unit tests | `node --test tests/*.test.mjs` (16 test cases: 10 commerce + 6 migration contract tests) executed inside the FreeMilk preview build (`npm run build`) | **Passed** — preview build succeeded (exit 0) on 2026-12-24 |
| TypeScript | `tsc -b` run as part of `npm run build` | **Passed** |
| Production bundle | `vite build` run as part of `npm run build` | **Passed**; preview published to `https://at-silver-krd0--preview.freemilk.app` |
| Git diff review | Manual review of intended files before commit | Pending commit step |

Unit test coverage:
- Iraqi mobile validation and normalization (valid/invalid/separators/null).
- WhatsApp number normalization and fallback.
- IQD formatting label behavior.
- Delivery fee with/without free-shipping threshold.
- Discount calculation (percent/amount/cap/negative).
- Order total with discount and delivery; never negative.
- Order status transition matrix and next-status options.
- Enabled governorates filtering for disabled (null) delivery fees.
- Order summary metrics excluding cancelled/returned orders from revenue and totals.
- Category slug validation (`isValidSlug`).
- Static migration contract checks (`tests/migrations.test.mjs`): dependency order, required columns/tables/RLS/revokes, duplicate aggregation clauses, coupon expiry/start/max/per-customer rules, returned status and transition trigger, rate-limit wrappers, and `track_order` not marked stable.

## Not executed (not available / not configured)

- **ESLint:** no ESLint configuration in repository; not run.
- **Dependency audit (`npm audit`):** no shell access in this environment; not run.
- **Automated integration tests** against a disposable Supabase project: not implemented.
- **Automated E2E/browser tests** (Playwright/Cypress): not implemented.
- **Lighthouse / accessibility audit:** not measured.
- **Concurrency stress test** for simultaneous orders: not executed.

## Previously verified against live production (earlier sessions, cited evidence)

These were executed manually through browser REST/RPC against the live Supabase project before this mission; they are **not** automated tests and were not re-run in this mission to avoid production data changes:

- Admin login (`info@at-silver.store`) succeeded; `profiles.role = 'admin'`.
- `place_order` created a test order, decremented stock 5→4, returned `order_number`, `total_iqd`, gift fields; admin could read it.
- `track_order` returned current status, history and item list with matching phone.
- Admin status change to `cancelled` restored stock to 5; test order was deleted afterwards.
- Storefront admin price-visibility toggle was tested live (prices rendered when `show_prices = true`, hidden when false).
- 133 active products; 75 highlight images returned HTTP 200.

## Required next tests (not yet automated)

- Invalid/expired/min-order/once-per-customer coupon cases.
- Insufficient stock, inactive product, duplicate cart lines, concurrent order attempts.
- Customer A vs Customer B isolation across favorites, addresses, carts, orders.
- Admin unauthorized access attempts (anon and non-admin authenticated).
- `returned` status flow after applying migration `202612270002`.
- Full browser E2E journey per mission checklist on a disposable environment.

## Test environment

- FreeMilk preview build environment: Node 22 (`node:22-slim` container), working directory `/workspace/site`.
- Unit tests have no external dependencies (Node built-in test runner and assertions).
