# AT SILVER — ARCHITECTURE AUDIT

## Current architecture

- **Entry:** `index.html` → `src/main.tsx` → `App`.
- **Routing:** client-side state routing in `App.tsx` driven by known pathnames (`/admin`, `/favorites`, `/policies`, `/compare`, `/faq`, `/account`, `/track`, `/size-guide`) plus `?product=<slug>` deep links. Browser back/forward is handled by a `popstate` listener in `App`.
- **State:** React hooks in `App` (products, settings, cart, favorites, compare, recently viewed, filters, UI modals). Cart/favorites/recently-viewed/compare persist in `localStorage`; customer cart/favorites/profile/addresses persist in Supabase.
- **Data access:** direct `supabase` queries from components and `App.tsx`. RLS is the authorization boundary.
- **Pure helpers:** currency formatting, order transition rules, phone validation, delivery/total calculation and WhatsApp formatting now live in `src/lib/commerce.js` with a typed contract in `src/lib/commerce.d.ts` (unit-tested).
- **Admin:** `Admin` component inside `App.tsx` with tabs: Overview, Products, Orders, Customers, Coupons, Reports, Settings, Security. Includes quick stock edit and quick price edit, order detail/invoice printing, CSV exports, reviews moderation, saved carts, governorate/top-product reports.

## Components and responsibilities

| Area | Location | Notes |
|---|---|---|
| Storefront pages | `src/App.tsx`, `src/components/*` | Home sections, filters/sort, favorites, compare, policies, FAQ, size guide, account, tracking |
| Cart & checkout | `src/App.tsx` (cart drawer, order success, tracking modal), `src/components/Checkout.tsx` | Server-authoritative totals via `place_order`; client totals only for preview |
| Product UI | `ProductCard.tsx`, `ProductModal.tsx`, `SearchBox.tsx` | Full image focus, story-image framing, reviews, stock alerts, share links, structured data |
| Customer account | `AccountView.tsx`, `AddressesView.tsx`, `TrackView.tsx` | Supabase Auth (phone → `<digits>@customers.atsilver`), RLS-scoped reads/writes |
| Admin | `src/App.tsx` (`Admin`, `OrderTable`, `StockQuickEdit`, `PriceQuickEdit`) | Protected by `profiles.role = 'admin'` evaluated in UI and enforced by RLS |
| Motion | `src/lib/motion.ts`, `IntroOverlay.tsx`, `Reveal.tsx` | GSAP/ScrollTrigger/Lenis with reduced-motion gating |

## Findings

1. **`App.tsx` remains a monolith (~4.8k lines).** Splitting the admin dashboard, checkout orchestration and storefront sections into feature modules is still recommended; doing it in one change would be high-risk. This mission extracted pure commerce rules only.
2. **No service layer abstraction.** Supabase queries are inline; consistent RLS enforcement is the main safety net. A `services/` layer is recommended for future maintainability.
3. **Typing:** core entities are typed (`types.ts`, `data.ts`), while some admin query rows use `any`. Remaining `any`s are localized to admin tables and were not changed broadly to avoid regressions.
4. **Error handling:** storefront actions surface toast errors; loading and empty states exist for catalog, account, favorites, compare and tracking.
5. **No code splitting:** one JS bundle (~713 KB pre-mission). Admin code ships to customers. Lazy-loading `Admin` would improve storefront performance and is a recommended next step.

## Changes made in this mission

- Added `src/lib/commerce.js` + `src/lib/commerce.d.ts` and extracted duplicated phone validation, delivery/total calculation, WhatsApp normalization, order transition rules, and currency formatting (re-exported from `src/data.ts` so existing imports keep working).
- Replaced duplicated Iraqi phone regexes in Checkout, ProductModal, AccountView, AddressesView, TrackView and App tracking modal with shared helpers.
- Enforced allowed order status transitions in the admin UI (options limited to valid next states; invalid transition triggers a toast).
- Added admin tabs: Customers (read-only customer directory with order counts and WhatsApp link), Reports (financial summary, governorate report, latest orders), Security (authenticated password change via Supabase Auth).
- Added `Product` JSON-LD injection in the product modal (offers omitted while prices are hidden).

## Not done / recommended next

- Phased extraction of `Admin` and storefront sections into `src/features/*`.
- Service layer + typed database schema generation.
- Code splitting (`React.lazy` for admin) and Lighthouse-based verification.
