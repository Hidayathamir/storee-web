# E2E Coverage Expansion — Design

Date: 2026-12-25
Status: Approved direction, pending user review of this document

## Goal

Expand live Playwright E2E tests from 9 scenarios to ~70, covering
positive, negative, boundary, and access-control paths for every user-visible
feature. Implement step by step: each step is 4–6 tests, one area, verified
green before the next step starts.

## Current state

9 live tests in `e2e/live/` (`playwright.live.config.ts`, real API at
`VITE_APP_API_URL`, default `http://localhost:23001`, mocking disabled):

- `browse.spec.ts` — search, wishlist toggle, reviews summary, seller
  flash-sales/vouchers pages render.
- `expanded.spec.ts` — register via UI, buy with voucher + seller ships,
  notifications after order, cancel pending order.
- `store-flow.spec.ts` — buyer buys, seller sees variant manager.

Known debt: each live spec duplicates the same `api()` seeding helper
(register user, login for token, create category/product/variant). Step 0
extracts it.

Out of scope: the legacy mocked suite (`e2e/tests/`, `playwright.config.ts`)
and its demo domain (teams/discussions/comments). It is not extended; removal
is a separate decision.

## Principles

- E2E asserts user-visible outcomes only: page content, navigation,
  redirects, visible error messages. Field-level validation matrices belong
  to unit tests, not E2E.
- Negative tests assert the visible error or redirect, and that state did
  not change (e.g., order still listed, stock unchanged).
- Every test seeds its own data via the real API through the shared helper;
  no reliance on pre-existing seed accounts.
- Each step ends with `npm run test:e2e:live` green. No step starts on a
  red suite.
- Tests share one worker (`workers: 1`) as configured; helper-generated
  unique usernames/suffixes prevent collisions.

## Foundation (Step 0)

New file `e2e/live/helpers.ts`:

- `api<T>(method, path, body?, token?)` — typed fetch against the API base
  URL, with the existing 429-retry behaviour.
- `makeUser()` — unique username/email/password; registers via API;
  returns credentials + login token.
- `makeAddress(token, overrides?)` — creates one address.
- `makeProduct(token, sellerToken)` / `makeVariant(...)` — category +
  product + variant with configurable price/stock/name.
- `makeOrder(...)` — full purchase path via cart/checkout APIs, returns
  order id.
- `loginViaUi(page, creds)` — UI login used by auth specs.

Refactor the 3 existing specs to import the helper; behaviour unchanged.
Acceptance: existing 9 tests pass unchanged.

## Test matrix by step

### Step 1 — Auth (`e2e/live/auth.spec.ts`, ~5)

- Login with valid credentials lands on `/app`.
- Login with wrong password shows error, stays on login page.
- Login with empty fields shows validation error.
- Register with duplicate email/username shows error.
- Logout returns to login; session persists after page reload while logged in.

### Step 2 — Access guards (`e2e/live/guards.spec.ts`, ~5)

- Anonymous user on `/app/cart` redirects to login.
- Anonymous user on `/app/seller/products` redirects to login.
- Buyer (non-seller) opening seller routes is blocked/redirected.
- Other user opening someone else's order detail is denied (`/app/orders/:id`).
- Already logged-in user visiting `/auth/login` redirects to `/app`.

### Step 3 — Catalog (`e2e/live/catalog.spec.ts`, ~5)

- Landing page and product listing render seeded products.
- Category filter narrows the listing.
- Sort control changes listing order.
- Search with no matches shows the empty state.
- Unknown product id shows the 404 page.

### Step 4 — Product detail + add to cart (~5)

- Variant switch updates displayed price and stock.
- Add to cart with quantity succeeds; cart badge/count updates.
- Out-of-stock variant cannot be added.
- Quantity greater than stock is rejected (visible error, cart unchanged).
- Quantity 1 is the minimum accepted value (boundary).

### Step 5 — Cart editing (~5)

- Increase/decrease quantity updates line total.
- Quantity below 1 is rejected/clamped with visible state.
- Remove item empties the cart; empty-cart state shown.
- Cart contents persist after page reload.
- Checkout from an empty cart is blocked.

### Step 6 — Checkout + vouchers (~6)

- Checkout with saved address succeeds; order appears in order list.
- Checkout without any address shows the address prompt/error.
- Invalid voucher code at checkout shows error, order not created.
- Expired voucher is rejected.
- Voucher below minimum spend is rejected.
- Valid voucher applies discount visible in totals (already covered; keep
  as regression).

### Step 7 — Payment + order lifecycle (~6)

- Successful payment moves order forward; status visible in detail.
- Failed payment shows error; retry with working method succeeds.
- Cancel pending order succeeds (already covered; regression).
- Cancel shipped/delivered order is blocked.
- Complete (confirm receipt) succeeds only after shipment.
- Double cancel / double pay is blocked; unknown order id shows 404.

### Step 8 — Addresses + profile (~6)

- Address create/edit/delete via UI.
- Set default address; delete default promotes another to default.
- Default address is preselected at checkout.
- Profile update (name/bio) persists after reload.
- Change password with wrong current password is rejected; with correct
  current password, new password logs in.
- Avatar upload valid image succeeds; oversized/non-image shows error
  (10MB limit already enforced in UI code).

### Step 9 — Reviews (~5)

- Submit rating + text after delivery; review appears on product detail.
- Submit before delivery is blocked/not offered.
- Empty review text is rejected.
- Edit and delete own review.
- Editing another user's review is blocked; duplicate review blocked.

### Step 10 — Wishlist + notifications (~5)

- Wishlist page lists toggled products.
- Remove from wishlist page updates list.
- Unread badge reflects unread notifications.
- Mark one / mark all read clears badge.
- Notification click navigates to the related order detail.

### Step 11 — Seller products/variants/images (~6)

- Create product via UI appears in public listing.
- Edit product name/price reflects publicly.
- Delete product removes it from listing.
- Variant add/edit/delete reflects on product detail (price/stock).
- Negative price or stock rejected with visible error.
- Product image upload valid sized ok; oversized/non-image rejected.

### Step 12 — Seller categories, flash sales, vouchers (~6)

- Category create/edit/delete; deleted category no longer filters.
- Flash sale create/edit/delete.
- Active flash sale shows discount price to buyer on detail/list.
- Flash sale with invalid dates/stock rejected.
- Voucher create/delete; percent over 100 rejected.

### Step 13 — States + full run (~4)

- Empty states: no orders, no notifications, no addresses.
- Slow route eventually renders content (assert final state; skeleton
  assertion only if the dev server exposes a delay).
- 404 route for unknown path.
- Full suite run: `npm run test:e2e:live` green end to end.

## Files

New: `e2e/live/helpers.ts`, `auth.spec.ts`, `guards.spec.ts`,
`catalog.spec.ts`, `cart.spec.ts`, `checkout.spec.ts`, `orders.spec.ts`,
`account.spec.ts`, `reviews.spec.ts`, `seller.spec.ts`, `seller-promo.spec.ts`,
`states.spec.ts` (wishlist/notifications fold into `account.spec.ts` or
`browse.spec.ts` extensions as implemented).

Modified: the 3 existing specs (helper import only).

Config: unchanged, unless a step needs a longer timeout; such changes must
be justified in that step.

## Risks

- Rate limiting (429) on the live API: helper keeps backoff retry.
- Order-state transitions depend on backend rules; if a UI path does not
  exist (e.g., confirm-receipt button), that scenario is dropped and noted,
  not faked.
- Runtime grows with suite size; steps stay small so failures are localised.

## Acceptance

- ~70 live scenarios across the steps above.
- Full suite green via `npm run test:e2e:live`.
- No production code changes expected. Any product bug found is reported
  separately, not fixed inside a test step.
