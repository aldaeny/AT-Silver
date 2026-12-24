# AT SILVER — TEST REPORT

## Executed checks (light/dark mode mission)

| Check | Command / method | Result |
|---|---|---|
| Unit tests | `node --test tests/*.test.mjs` (23 test cases: 10 commerce + 6 migration contract + 7 theme/dark-mode contract tests) executed inside the FreeMilk preview build (`npm run build`) | **Passed** (exit 0) |
| TypeScript | `tsc -b` run as part of `npm run build` | **Passed** |
| Production bundle | `vite build` run as part of `npm run build` | **Passed**; preview published to `https://at-silver-krd0--preview.freemilk.app` |
| Theme browser verification (phone 394×669, phone 430×932, desktop 1280×800) | Manual guided checks in the preview via the web inspector (computed styles, DOM attributes, localStorage, meta, screenshots) | **Passed for verified surfaces** — details below; authenticated admin dashboard not reachable in preview (Supabase env absent) |
| Git diff review | Manual review of intended files before commit | Pending commit step |

Theme/dark-mode contract tests added (`tests/theme.test.mjs`):
- Light/dark token palettes exist, are valid hex values for `theme-color`, differ from each other, and transition duration is within 200–300 ms.
- Initial theme resolution: stored choice wins, otherwise system preference (`prefers-color-scheme: dark`), otherwise light.
- `localStorage` read/write uses key `ats-theme`, tolerates blocked/throwing storage and invalid values.
- `applyTheme` sets `data-theme`, inline `color-scheme`, and `<meta name="theme-color">` content.
- `initTheme` combines storage and system preference and applies them to the document.
- `watchSystemTheme` follows system changes only when no explicit choice is stored, and cleans up its listener.
- Static contract: `index.html` has `data-theme="light"` default, theme-color meta, no-flash inline boot script reading `ats-theme` and `prefers-color-scheme`; `src/styles.css` has light/dark root blocks, dark overrides for all key semantic tokens, 260 ms theme transition and reduced-motion override; `public/404.html` carries the same theme boot script, dark palette and meta.

## Browser verification of light/dark mode (factual results)

Verified in the published preview (`https://at-silver-krd0--preview.freemilk.app`) with the shared web inspector:
- **Toggle:** header button with Moon/Sun icon and Arabic aria-label (`التبديل إلى الوضع الليلي` / `التبديل إلى الوضع النهاري`) switches `html[data-theme]`, `color-scheme`, `<meta name="theme-color">` (`#f6f0e6` light ↔ `#1a1816` dark) and `localStorage['ats-theme']`; `aria-pressed` tracks the theme.
- **Persistence & no-flash boot:** reload restores light or dark from `ats-theme` before first paint; inline script applies theme pre-paint. System preference is followed only when no stored choice exists (in the test browser with `prefers-color-scheme: dark`, no stored key resolved to dark; storing `light` resolved to light).
- **Storefront pages/components visually checked in dark and/or both themes:** home page (announcement bar, header, mobile menu, hero, trust strip, categories, product grid/cards, bestsellers/empty state, story, gift, follow band, footer), product modal (gallery, price, add-to-bag, reviews, close button), cart drawer, checkout modal (fields, selects, labels, summary, buttons), policies, FAQ, track order, account, favorites, compare, size guide, admin login screen (with its own theme toggle), and the 404 page in both dark and light.
- **Dark-mode scan:** no stray light panels or white remnants found in verified surfaces; intentional light surfaces are sand/action buttons (`--action-bg`) with dark ink. Muted helper text contrast was raised (`--muted: oklch(0.72 0.012 82)` in dark).
- **404 page:** `public/404.html` now follows the stored/system theme (`data-theme`, `color-scheme`, `theme-color`, dark `#141210` / light `#f6f1e8`), verified in both modes.
- **Intro overlay:** initial light-mode refresh no longer shows a dark overlay; `:root[data-theme='light'] .intro` computed background verified as ivory `oklch(0.975 0.007 85)`.
- **Modal sizing:** desktop `.product-modal` measured 1040 × 660 CSS px in dark mode (not collapsed); mobile modal opens full-width with internal scroll and add-to-bag reachable. Added plain `height` fallbacks before `svh` expressions for browsers without `svh`.
- **Responsive safeguards added:** admin top bar wraps on narrow screens; header logo shrinks below 360 px so the extra theme button does not overflow at 320 px.

## Not executed / environment limits

- **Authenticated admin dashboard (overview, products, categories, orders, customers, inventory, coupons, reports, settings, security, activity):** not visually exercised in this mission. The FreeMilk preview build has no Supabase env configured (`!supabase`), so admin login shows `لوحة الإدارة تحتاج إعداد Supabase`. Admin login screen and all admin styles were verified via theme tokens/static audit only; admin dashboard visual verification is pending on an environment with Supabase configured (production/staging).
- **Order submission / tracking results / account data states:** not submitted to avoid writing production data; checkout modal fields and summary were visually verified in dark mode, and track/account/favorites/compare views were verified in their preview/demo states.
- **Real-device iOS/Android pass and real-time transition/motion measurements:** not performed; desktop inspector ran partly in static rendering mode where CSS transitions freeze, so colors were verified via computed styles rather than motion playback.
- **Direct deep links on the FreeMilk preview server:** opening SPA routes such as `/policies`, `/faq`, `/account` directly on the preview returns `public/404.html` (the preview server does not apply `vercel.json` rewrites); in-app navigation works, and the 404 page is now themed. Production Vercel uses `vercel.json` rewrites.
- **ESLint:** no ESLint configuration in repository; not run.
- **Dependency audit (`npm audit`):** no shell access in this environment; not run.
- **Automated integration tests** against a disposable Supabase project: not implemented.
- **Automated E2E/browser tests** (Playwright/Cypress): not implemented (visual checks were manual via inspector).
- **Lighthouse / accessibility audit:** not measured.
- **Concurrency stress test** for simultaneous orders: not executed.

## Previously verified against live production (earlier sessions, cited evidence)

These were executed manually through browser REST/RPC against the live Supabase project before this mission; they are **not** automated tests and were not re-run to avoid production data changes:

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
- Authenticated admin dashboard visual smoke test in both themes with Supabase configured.
- Full browser E2E journey per mission checklist on a disposable environment.

## Test environment

- FreeMilk preview build environment: Node 22 (`node:22-slim` container), working directory `/workspace/site`.
- Unit tests have no external dependencies (Node built-in test runner and assertions).
- Preview URL: `https://at-silver-krd0--preview.freemilk.app`.
