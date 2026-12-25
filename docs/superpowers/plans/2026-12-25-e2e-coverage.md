# E2E Coverage Expansion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expand live Playwright E2E tests from 9 scenarios to ~70, implemented in 13 small verified steps.

**Architecture:** New shared seed helper `e2e/live/helpers.ts` replaces the duplicated `api()` + cookie-login code in the 3 existing specs. Each later task adds one spec file in `e2e/live/` (or extends an existing one) using the helper. `playwright.live.config.ts` stays unchanged unless a task justifies a change.

**Tech Stack:** Playwright (`@playwright/test` ^1.49.1), real backend at `VITE_APP_API_URL` (default `http://localhost:23001`), Vite dev server on port 5173 via `webServer` config.

## Global Constraints

- Run command for every verification: `npm run test:e2e:live` (full) or `npx playwright test --config playwright.live.config.ts <file>` (single spec).
- Backend must be up (`curl http://localhost:23001/api/products` → 200). Frontend mocking disabled by live config.
- Each step: 4–6 tests, one area, suite green before next step. No production code changes expected; report bugs separately, do not fix inside a test step.
- Tests seed via real API only. Unique suffix per run (`Date.now()` base36 + random) for usernames, slugs, SKUs, voucher codes.
- `workers: 1` in live config — do not parallelize.
- Locators: role/label/text selectors as in existing specs (`getByRole`, `getByLabel`, `getByText`). Keep the 15_000ms expect timeouts.
- Negative tests assert visible error/redirect AND unchanged state.

---

### Task 0: Shared seed helper

**Files:**

- Create: `e2e/live/helpers.ts`
- Modify: `e2e/live/browse.spec.ts`, `e2e/live/expanded.spec.ts`, `e2e/live/store-flow.spec.ts` (remove local `api()`, `suffix/username/password/token` globals, `enterApp`/`loginUI`; import from helper)

**Interfaces:**

- Produces (used by all later tasks):
  - `export const API: string`
  - `export function suffix(): string` — call once per spec file, store in module const.
  - `export async function api<T>(method: string, path: string, body?: unknown, token?: string, attempt?: number): Promise<T>` — JSON envelope `{ data }`, 429 retry with backoff (7 attempts, 2.5s×(attempt+1)).
  - `export interface SeededUser { username: string; password: string; token: string }`
  - `export async function makeUser(sfx: string): Promise<SeededUser>` — `POST /api/users` then `POST /api/users/_login`.
  - `export async function makeCategory(token: string, sfx: string): Promise<{ id: number }>`
  - `export async function makeProduct(token: string, sfx: string, categoryId: number, over?: Partial<{name:string;price:number;stock:number}>): Promise<{ id: number; name: string; variantId: number }>` — product `status: 'active'`, variant options `[{name:'Size',value:'M'}]`, default price 100000, stock 5.
  - `export async function makeVoucher(token: string, sfx: string, over?: object): Promise<{ code: string }>` — percent 10, min_spend 0, usage_limit 100, expires +30d.
  - `export async function makeAddress(token: string, over?: object): Promise<{ id: number }>` — body fields as in `expanded.spec.ts` cancel test (`label, recipient_name, phone, province, city, district, postal_code, detail`).
  - `export async function enterApp(page: Page, token: string): Promise<void>` — addCookies `access_token` (domain localhost, httpOnly, SameSite Lax) + `sessionStorage.setItem('storee-session','1')`, goto `/`, click Dashboard link, expect `/app`, expect notifications link visible.
  - `export async function loginUI(page: Page, creds: {username,password}): Promise<void>` — copied verbatim from `expanded.spec.ts` (login attempts ×6 with backoff, cookie poll, Dashboard fallback).

- [ ] **Step 1: Create `helpers.ts`** with the code above, lifted verbatim from the three specs (comments included; each spec's seed block becomes a helper call).

- [ ] **Step 2: Refactor the 3 specs** to import helpers; keep all test bodies and assertions identical. `store-flow.spec.ts` keeps its in-test seeding but calls `makeUser/makeCategory/makeProduct`.

- [ ] **Step 3: Run full suite**

Run: `npm run test:e2e:live`
Expected: 9 passed, 0 failed.

- [ ] **Step 4: Lint + typecheck**

Run: `npx tsc --noEmit` (or project script) and `npm run lint -- e2e/live`
Expected: no errors in `e2e/live/`.

- [ ] **Step 5: Commit**

```bash
git add e2e/live/helpers.ts e2e/live/browse.spec.ts e2e/live/expanded.spec.ts e2e/live/store-flow.spec.ts
git commit -m "test(e2e): extract shared live seed helper, behaviour unchanged"
```

---

### Task 1: Auth spec

**Files:**

- Create: `e2e/live/auth.spec.ts`

**Interfaces:**

- Consumes: `helpers.ts` (`api`, `makeUser`, `suffix`).

- [ ] **Step 1: Write 5 tests**

1. `login with valid credentials lands in app` — UI login via nav Log in link; expect URL `/app` and notifications link visible.
2. `login with wrong password shows error and stays` — UI login, wrong password; expect error toast/text visible, URL still `/auth/login`, no `access_token` cookie.
3. `login with empty fields shows validation error` — submit empty; expect validation message visible.
4. `register with duplicate email shows error` — register user via API, then UI-register same email; expect error visible, no cookie.
5. `session persists after reload; logout returns to login` — login UI, `page.reload()`, expect still in app; click user menu → Sign out (fallback: clear via nav link if menu differs); expect login page.

Selector notes: login/register form labels are `/username/i`, `/^password/i`, `/full name/i`, `/email/i` (from `expanded.spec.ts`). Error assertion uses `getByText(/invalid|incorrect|failed|error/i)` with 15s timeout, adapted to the actual toast text on first run.

- [ ] **Step 2: Run**

Run: `npx playwright test --config playwright.live.config.ts e2e/live/auth.spec.ts`
Expected: 5 passed.

- [ ] **Step 3: Run full suite, commit**

```bash
npm run test:e2e:live
git add e2e/live/auth.spec.ts
git commit -m "test(e2e): auth positive and negative scenarios"
```

---

### Task 2: Access guards spec

**Files:**

- Create: `e2e/live/guards.spec.ts`

**Interfaces:**

- Consumes: `helpers.ts` (`makeUser`, `makeProduct`, `enterApp`, `api`).

- [ ] **Step 1: Write 5 tests**

1. `anonymous cart redirects to login` — fresh context, goto `/app/cart`; expect URL `/auth/login`.
2. `anonymous seller products redirects to login` — goto `/app/seller/products`; expect `/auth/login`.
3. `buyer blocked from seller routes` — `enterApp` with buyer token; goto `/app/seller/products`; expect NOT the seller page (redirect or access message). Record actual behaviour; assert URL/text accordingly.
4. `other user cannot open my order` — user A creates order via API (`makeOrder`-style: address + cart item + `POST /api/orders`); user B `enterApp`, goto `/app/orders/{id}`; expect denial/404 text and order id absent.
5. `logged-in user on login page redirects to app` — `enterApp`, goto `/auth/login`; expect URL `/app`.

- [ ] **Step 2: Run spec, then full suite.**

Run: `npx playwright test --config playwright.live.config.ts e2e/live/guards.spec.ts && npm run test:e2e:live`
Expected: all passed.

- [ ] **Step 3: Commit**

```bash
git add e2e/live/guards.spec.ts
git commit -m "test(e2e): route guard and ownership scenarios"
```

---

### Task 3: Catalog spec

**Files:**

- Create: `e2e/live/catalog.spec.ts`

**Interfaces:**

- Consumes: `helpers.ts` (`makeUser`, `makeCategory`, `makeProduct`).
- Routes: `/` landing, `/products` with query params `q, category_id, seller_id, min_price, max_price, min_rating, in_stock, sort` (`src/config/paths.ts`).

- [ ] **Step 1: Seed two products** in different categories (prices 100000 and 200000) in `beforeAll`.

- [ ] **Step 2: Write 5 tests**

1. `landing and listing render seeded products` — goto `/`, expect product names visible (regression of browse search).
2. `category filter narrows listing` — goto `/products?category_id={id}`; expect only that category's product name visible, other absent.
3. `sort changes listing order` — goto `/products?sort=...` using the UI sort control values discovered on the page; assert first visible product differs between asc/desc (or ascending price order). If no sort UI exists, drive via URL param and assert order of the two seeded names.
4. `search with no matches shows empty state` — search gibberish; expect empty-state text visible.
5. `unknown product id shows 404` — goto `/products/999999999`; expect 404/not-found text.

- [ ] **Step 3: Run spec + full suite; commit.**

```bash
npx playwright test --config playwright.live.config.ts e2e/live/catalog.spec.ts && npm run test:e2e:live
git add e2e/live/catalog.spec.ts
git commit -m "test(e2e): catalog filter sort search 404 scenarios"
```

---

### Task 4: Product detail + add to cart

**Files:**

- Create: `e2e/live/product.spec.ts`

**Interfaces:**

- Consumes: `helpers.ts` (`makeUser`, `makeProduct` with stock/price overrides, `enterApp`).
- Add a second variant via `POST /api/products/{id}/variants` (price 150000, stock 0) for boundary tests.

- [ ] **Step 1: Write 5 tests**

1. `variant switch updates price and stock` — open detail, select other variant; expect new price text visible.
2. `add to cart with quantity succeeds` — detail page, click Add to cart; expect URL `/app/cart` and product name in cart.
3. `out-of-stock variant cannot be added` — select stock-0 variant; expect Add button disabled/absent or error on click; cart remains empty (badge/empty text).
4. `quantity greater than stock rejected` — set quantity above stock if UI exposes quantity input; expect error and cart unchanged. If UI has no quantity input, assert via API `POST /api/cart/items` error surfaced as toast after UI add attempt — record outcome, assert cart empty.
5. `quantity 1 minimum boundary` — add with quantity 1 succeeds (covered by test 2 if no input; then assert decrement below 1 disabled in cart — fold into Task 5 if absent).

- [ ] **Step 2: Run spec + full suite; commit.**

```bash
npx playwright test --config playwright.live.config.ts e2e/live/product.spec.ts && npm run test:e2e:live
git add e2e/live/product.spec.ts
git commit -m "test(e2e): product detail variant and add-to-cart scenarios"
```

---

### Task 5: Cart editing

**Files:**

- Create: `e2e/live/cart.spec.ts`

**Interfaces:**

- Consumes: `helpers.ts` (`makeUser`, `makeProduct`, `enterApp`, `api`). Seed cart items via `POST /api/cart/items {variant_id, quantity}`.

- [ ] **Step 1: Write 5 tests**

1. `increase and decrease quantity updates total` — cart page; click +/- controls; expect line total changes.
2. `quantity below 1 rejected or clamped` — decrease at 1; expect quantity stays 1 or item removed per UI behaviour; assert visible state.
3. `remove item empties cart` — remove; expect empty-cart text, product name absent.
4. `cart persists after reload` — add via API, goto cart, reload; expect item still listed.
5. `checkout from empty cart blocked` — empty cart; click Checkout; expect still on cart or error text.

- [ ] **Step 2: Run spec + full suite; commit.**

```bash
npx playwright test --config playwright.live.config.ts e2e/live/cart.spec.ts && npm run test:e2e:live
git add e2e/live/cart.spec.ts
git commit -m "test(e2e): cart quantity remove persistence scenarios"
```

---

### Task 6: Checkout + vouchers

**Files:**

- Create: `e2e/live/checkout.spec.ts`

**Interfaces:**

- Consumes: `helpers.ts` (`makeUser`, `makeProduct`, `makeAddress`, `makeVoucher`, `enterApp`, `api`).
- Checkout form fields (from `store-flow.spec.ts`): address form labels `recipient name, phone, label, province, city, district, postal code, full address`; buttons `add address`, `save address`, `place order`; voucher input label `/voucher code/i`.

- [ ] **Step 1: Write 6 tests**

1. `checkout with saved address creates order` — seed address + cart item via API; UI checkout, Place order (retry loop ×4 for 429 as in store-flow); expect URL `/app/orders...` and order listed.
2. `checkout without address prompts for address` — fresh user, cart item seeded, no address; checkout shows Add address flow; completing it allows order (or assert prompt visible if flow differs).
3. `invalid voucher rejected at checkout` — fill `NOPE{sfx}`; expect error text, Place order still possible without discount OR blocked — assert Discount absent and no order created yet.
4. `expired voucher rejected` — voucher with `expires_at` in past (API may reject creation; if so create valid then rely on backend date check — if creation fails in helper run, seed expired via direct payload and assert UI error).
5. `voucher below min spend rejected` — voucher `min_spend` above cart total; expect error, no Discount line.
6. `valid voucher applies discount (regression)` — already covered in `expanded.spec.ts`; add assertion of Discount amount text if visible, else mark covered and skip duplicate.

- [ ] **Step 2: Run spec + full suite; commit.**

```bash
npx playwright test --config playwright.live.config.ts e2e/live/checkout.spec.ts && npm run test:e2e:live
git add e2e/live/checkout.spec.ts
git commit -m "test(e2e): checkout address and voucher scenarios"
```

---

### Task 7: Payment + order lifecycle

**Files:**

- Create: `e2e/live/orders.spec.ts`

**Interfaces:**

- Consumes: `helpers.ts` (`makeUser`, `makeProduct`, `makeAddress`, `enterApp`, `api`).
- Order seed helper (in-spec): address → `POST /api/cart/items` → `POST /api/orders {address_id}` → pending_payment order. Pay via `POST /api/orders/{id}/pay` (check `usePayOrder` in `src/features/orders/api/orders.ts` for exact path/body at implementation time). Ship via seller UI as in `expanded.spec.ts`. Complete via UI button if present (`useCompleteOrder` exists).

- [ ] **Step 1: Write 6 tests**

1. `pay pending order reaches Paid` — UI Pay now retry loop (from store-flow), expect `Paid` text.
2. `failed payment shows error, retry succeeds` — attempt pay with invalid method if UI exposes method choice; else skip-with-note and assert double-pay blocked (test 5 covers negative path). Record which path was taken in test comment.
3. `cancel pending order (regression)` — covered in expanded; re-assert via API-seeded pending order if cheap.
4. `cancel shipped order blocked` — ship order via API/UI, open detail as buyer; expect no Cancel button or error on attempt.
5. `complete only after shipped` — attempt complete on pending order (button absent or error); ship, then complete; expect Completed status text.
6. `double cancel/pay blocked; unknown order 404` — cancel twice via API-seeded order, second attempt error/absent button; goto `/app/orders/999999999` expect not-found text.

- [ ] **Step 2: Run spec + full suite; commit.**

```bash
npx playwright test --config playwright.live.config.ts e2e/live/orders.spec.ts && npm run test:e2e:live
git add e2e/live/orders.spec.ts
git commit -m "test(e2e): payment and order lifecycle scenarios"
```

---

### Task 8: Addresses + profile

**Files:**

- Create: `e2e/live/account.spec.ts`

**Interfaces:**

- Consumes: `helpers.ts` (`makeUser`, `makeAddress`, `enterApp`, `api`).
- Address API: `GET/POST /api/addresses`, `PATCH])[id]`, `DELETE /api/addresses/{id}`, set-default endpoint per `src/features/addresses/api/addresses.ts` (`useSetDefaultAddress`).
- Profile: `useUpdateProfile`, `useUploadAvatar` (`POST /api/users/_current/avatar`, 10MB UI limit).

- [ ] **Step 1: Write 6 tests**

1. `address create edit delete via UI` — `/app/addresses`; add, edit detail, delete; assert texts appear/disappear.
2. `set default; deleting default promotes another` — seed 2 addresses via API, set default via UI, delete it; expect other marked default.
3. `default address preselected at checkout` — seeded default; goto checkout; expect default detail visible without adding.
4. `profile update persists after reload` — fill Bio (label `/bio/i`), submit, reload, expect value.
5. `change password wrong current rejected; correct works` — wrong current → error; correct → success; logout, login with new password via API `POST /api/users/_login` to verify.
6. `avatar upload valid ok; oversized/non-image rejected` — `setInputFiles` with a small PNG buffer (valid) and a >10MB buffer (reject) / `.txt` file (reject); assert error texts `Image must be 10MB or smaller.` / `Please choose an image file.` where applicable.

- [ ] **Step 2: Run spec + full suite; commit.**

```bash
npx playwright test --config playwright.live.config.ts e2e/live/account.spec.ts && npm run test:e2e:live
git add e2e/live/account.spec.ts
git commit -m "test(e2e): address profile password avatar scenarios"
```

---

### Task 9: Reviews

**Files:**

- Create: `e2e/live/reviews.spec.ts`

**Interfaces:**

- Consumes: `helpers.ts` (`makeUser`, `makeProduct`, `makeAddress`, `enterApp`, `api`).
- Review API: `POST /api/products/{id}/reviews` (`createReview`), `PATCH` update, `DELETE` (`src/features/products/api/reviews.ts`).

- [ ] **Step 1: Seed a delivered order** — API: order → pay → ship (seller token = same user is seller in this app's model; verify ship endpoint `useShipOrder`/seller ship form) → complete. If complete endpoint requires delivered status flow, use whatever API sequence the UI uses; capture ids.

- [ ] **Step 2: Write 5 tests**

1. `submit review after delivery appears on detail` — UI review form (rating + text), submit, expect text on product page.
2. `review before delivery blocked` — fresh product/order not completed; expect review form absent or submit error.
3. `empty review text rejected` — submit empty; expect validation error.
4. `edit and delete own review` — edit text, assert; delete, assert absent.
5. `cannot edit others review; duplicate blocked` — second user sees no edit on first user's review; same user submits second review → error or update prompt.

- [ ] **Step 3: Run spec + full suite; commit.**

```bash
npx playwright test --config playwright.live.config.ts e2e/live/reviews.spec.ts && npm run test:e2e:live
git add e2e/live/reviews.spec.ts
git commit -m "test(e2e): review lifecycle scenarios"
```

---

### Task 10: Wishlist + notifications

**Files:**

- Create: `e2e/live/wishlist-notifications.spec.ts` (or extend `browse.spec.ts`/`expanded.spec.ts` — prefer new file)

**Interfaces:**

- Consumes: `helpers.ts` (`makeUser`, `makeProduct`, `enterApp`, `api`).
- Notifications API: `GET /api/notifications`, mark-read / mark-all-read (`src/features/notifications/api/notifications.ts`).

- [ ] **Step 1: Write 5 tests**

1. `wishlist page lists toggled product` — toggle via detail (as browse test), goto `/app/wishlist`, expect name.
2. `remove from wishlist page updates list` — remove button on wishlist page; expect absent.
3. `unread badge reflects notifications` — seed order events via API purchase; expect badge/count text > 0 in nav.
4. `mark one and mark all read clears badge` — notifications page; mark one read, badge decrements; mark all, badge gone.
5. `notification click opens order detail` — click notification linked to order; expect URL `/app/orders/{id}`.

- [ ] **Step 2: Run spec + full suite; commit.**

```bash
npx playwright test --config playwright.live.config.ts e2e/live/wishlist-notifications.spec.ts && npm run test:e2e:live
git add e2e/live/wishlist-notifications.spec.ts
git commit -m "test(e2e): wishlist page and notification scenarios"
```

---

### Task 11: Seller products/variants/images

**Files:**

- Create: `e2e/live/seller.spec.ts`

**Interfaces:**

- Consumes: `helpers.ts` (`makeUser`, `makeCategory`, `enterApp`, `api`).
- Seller UI (store-flow): `seller products` nav link, `edit product`, label `/product name/i`, `save product`, `add variant`. Image upload (`uploadProductImage`, input `aria-label=Upload image for {name}`, 10MB limit, errors `Please choose an image file.` / `Image must be 10MB or smaller.`).

- [ ] **Step 1: Write 6 tests**

1. `create product via UI appears in public listing` — seller products page form; submit; goto `/products`; expect name.
2. `edit product name/price reflects publicly` — edit via UI (as store-flow); expect new name on listing/detail.
3. `delete product removes from listing` — delete seeded product; expect absent from `/products` search.
4. `variant add/edit/delete reflects on detail` — add variant via UI; detail shows new option/price; edit price; delete; assert each.
5. `negative price or stock rejected` — submit variant/product with -1; expect visible error, item absent.
6. `product image upload valid ok; oversized/non-image rejected` — `setInputFiles` PNG buffer ok (image appears or success state); >10MB and `.txt` show the two error texts above.

- [ ] **Step 2: Run spec + full suite; commit.**

```bash
npx playwright test --config playwright.live.config.ts e2e/live/seller.spec.ts && npm run test:e2e:live
git add e2e/live/seller.spec.ts
git commit -m "test(e2e): seller product variant image scenarios"
```

---

### Task 12: Seller categories, flash sales, vouchers

**Files:**

- Create: `e2e/live/seller-promo.spec.ts`

**Interfaces:**

- Consumes: `helpers.ts` (`makeUser`, `makeProduct`, `makeVoucher`, `enterApp`, `api`).
- Pages: `/app/seller/categories`, `/app/seller/flash-sales`, `/app/seller/vouchers`. Flash-sale create payload: `{name, starts_at, ends_at, variants:[{variant_id, flash_price, flash_stock}]}` (from browse seed).

- [ ] **Step 1: Write 6 tests**

1. `category create edit delete` — UI CRUD on categories page; assert listing filter reflects deletion.
2. `flash sale create edit delete` — UI create with future window; edit name; delete; assert absent on seller page.
3. `active flash sale shows discount to buyer` — seed active sale via API; buyer opens detail; expect flash price text visible.
4. `flash sale invalid dates/stock rejected` — ends before starts / negative flash_stock; expect error.
5. `voucher create delete via UI` — seller vouchers page; create code; assert listed; delete; assert absent.
6. `voucher percent over 100 rejected` — submit discount_value 150; expect visible error.

- [ ] **Step 2: Run spec + full suite; commit.**

```bash
npx playwright test --config playwright.live.config.ts e2e/live/seller-promo.spec.ts && npm run test:e2e:live
git add e2e/live/seller-promo.spec.ts
git commit -m "test(e2e): seller category flash-sale voucher scenarios"
```

---

### Task 13: States + full run

**Files:**

- Create: `e2e/live/states.spec.ts`

**Interfaces:**

- Consumes: `helpers.ts` (`makeUser`, `enterApp`).

- [ ] **Step 1: Write 4 tests**

1. `empty states render` — fresh user: `/app/orders`, `/app/notifications`, `/app/addresses` show empty-state text.
2. `unknown route shows 404` — goto `/definitely-not-a-route`; expect not-found text.
3. `slow route eventually renders` — goto `/products` with network throttling if available (`page.route` delay), else plain goto; assert final content visible within expect timeout.
4. `full purchase smoke (regression)` — end-to-end API-seeded order visible in UI orders list (lightweight guard against helper drift).

- [ ] **Step 2: Full suite + lint + typecheck**

Run: `npm run test:e2e:live && npx tsc --noEmit`
Expected: all tests pass (~70), no type errors.

- [ ] **Step 3: Commit**

```bash
git add e2e/live/states.spec.ts
git commit -m "test(e2e): empty and not-found states, full suite green"
```

---

## Self-Review

- Spec coverage: Steps 1–13 map 1:1 to Tasks 1–13; Step 0 → Task 0. All spec scenarios (auth, guards, catalog, detail, cart, checkout, lifecycle, account, reviews, wishlist/notifications, seller, promo, states) have a task.
- Deviations from spec: `wishlist-notifications.spec.ts` chosen (new file) over folding into account/browse — keeps files focused. Task 4 test 5 and Task 7 test 2 include explicit fallback branches where the UI affordance is unverified; fallback must be recorded in a test comment at implementation time.
- No placeholders: every task lists concrete selectors, payloads, commands, and expected outcomes derived from existing specs and feature APIs.
- Type consistency: helper signatures defined once in Task 0 and referenced identically in Tasks 1–13.
