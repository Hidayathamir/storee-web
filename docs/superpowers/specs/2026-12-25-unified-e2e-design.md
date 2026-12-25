# Unified E2E design: one suite, mock or live backend

Date: 2026-12-25
Status: approved direction (user), pending spec review

## Goal

One Playwright test suite runs unchanged against two backends:

- **Live**: real Go API on `http://localhost:23001` (current `e2e/live/`, 62 tests).
- **Mock**: MSW mock server (`mock-server.ts`, handlers in `src/testing/mocks/handlers/`).

Mode is chosen at run time by `E2E_MODE=mock|live`. Same spec files, same test bodies.

## Current state

- Live suite works: 62 tests, 13 files, `e2e/live/*.spec.ts`, config `playwright.live.config.ts`, script `npm run test:e2e:live`.
- Mock suite is broken and stale: `e2e/tests/` (2 files) imports missing `src/testing/data-generators`; tests are bulletproof-react demo flows (discussions/teams), unrelated to storee. `mock-server.ts` imports missing `src/testing/mocks/db`. CI `e2e` job (`npm run test-e2e`) would fail the same way.
- Mock handlers exist but are mostly static fixtures (70 endpoints across auth/cart-orders/products/promo/seller). Reviews list returns empty; no stateful CRUD, no per-user isolation.
- Live helpers (`e2e/live/helpers.ts`) seed via real API: `makeUser`, `makeCategory`, `makeProduct`, `makeVoucher`, `makeAddress`, `seedAuthCookies`, `loginUI`, `searchAndOpen`, `enterApp`.

## Design

### 1. Mode switch

- `E2E_MODE` env var, values `live` (default) and `mock`.
- `playwright.live.config.ts` and `playwright.config.ts` both read it:
  - `live`: `VITE_APP_API_URL=http://localhost:23001`, mocking disabled, testDir `e2e/live`.
  - `mock`: `VITE_APP_API_URL=http://localhost:8080/api`-style mock origin per existing `.env.example-e2e`, `VITE_ENABLE_API_MOCKING=false` with external mock server, or MSW in-browser. Decision at implementation: reuse `mock-server.ts` (express + `createMiddleware`) on port from `APP_MOCK_API_PORT`, started by Playwright `webServer` in mock mode only. Vite dev server serves the app in both modes.
- Scripts: `npm run test:e2e` (default live, alias of current live), `npm run test:e2e:mock`, `npm run test:e2e:live`. Legacy `test-e2e` script replaced.
- CI: `e2e` job switches to mock mode (`E2E_MODE=mock npm run test:e2e:mock`) so PRs get fast deterministic coverage without backend services. Live run stays manual/local until backend services exist in CI.

### 2. Helpers: one seeding interface, two implementations

`e2e/live/helpers.ts` gains a mode branch. Public signatures unchanged (`makeUser(suffix)`, `makeProduct(token, suffix, categoryId, over)`, etc.), so specs do not change except where noted in section 4.

- Live implementation: current code, untouched.
- Mock implementation:
  - `makeUser` registers via `POST /api/users` then logs in; mock returns token `test-jwt-token` plus `Set-Cookie: access_token=...`. Cookie seeding (`seedAuthCookies`) works identically because the mock accepts any `access_token` cookie (existing `_current` handler already checks this).
  - Every created entity gets a unique id from the in-memory store (section 3). Product/category/voucher/address/cart/order creation mirror live payloads and return the same envelope shape.
  - No rate-limit retries needed in mock mode (429 paths stay in live branch only; the `api()` retry loop is harmless and kept).

Mock handlers that must become stateful (currently static or missing):

| Area                 | Needed behaviour                                                                                                                                                                                                                                                        |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| users                | register stores user; login validates password (wrong → 401); `_current` echoes stored user; duplicate email → error; PATCH updates profile incl. password change with current-password check (401 `invalid current password`)                                          |
| categories           | create/list; product listing filter by `category_id` uses stored products                                                                                                                                                                                               |
| products             | create with variants; `_search` honours `q` substring, `category_id`, `sort` (price_asc/price_desc/newest/rating), price bands, pagination `offset`/`limit` + `has_more`; detail 404 for unknown id; variants CRUD; image upload/delete endpoints already present, keep |
| cart                 | items add/update/remove with stock clamp (qty < 1 → 1, qty > stock → stock); totals computed from stored items                                                                                                                                                          |
| orders               | create from cart + address (+ optional voucher validation: invalid/expired/min-spend → error at preview); pay → pending, confirm → paid; cancel; shipments create → shipped; complete → completed; wrong-user order get → error; unknown id → error                     |
| vouchers/flash-sales | create/list/delete; preview discount math (percent, min_spend, expiry); flash sale active window price override                                                                                                                                                         |
| reviews              | create requires completed purchase (403 otherwise), duplicate → 409, rating range 0/6 → 400; list + summary (`average_rating`, `review_count`); update/delete owner-only, others → 404                                                                                  |
| wishlist             | add/remove/status/list per user                                                                                                                                                                                                                                         |
| notifications        | order lifecycle events create records synchronously (no Kafka lag): buyer gets payment/shipped/completed, seller gets new-order/paid; unread-count, mark-read, mark-all-read stateful                                                                                   |
| addresses            | CRUD + set-default; deleting default promotes another (oldest remaining)                                                                                                                                                                                                |

### 3. Mock store

- New `src/testing/mocks/db.ts` (referenced by `mock-server.ts` today but missing): in-memory maps keyed by entity, seeded with the existing `mockUser`/`mockProduct` fixtures so unit tests keep working.
- `initializeDb()` resets state; called once at server start. Each `makeUser` in helpers creates fresh entities, so tests stay isolated without reset endpoints. IDs increment per entity type.
- Handlers compose from existing files (`auth.ts`, `products.ts`, `cart-orders.ts`, `promo.ts`, `seller.ts`); shared helpers (`envelope`, `errorEnvelope`, `listEnvelope`) reused. The `The reason ... is because ...` comment rule applies to new/changed handlers and specs.

### 4. Spec adaptations (minimal, per-mode branches recorded in comments)

Specs keep one body. Differences handled in helpers or small branches:

- **No Kafka lag in mock**: notification polls resolve immediately; the 120s poll timeouts stay but pass fast.
- **No 429 in mock**: retry loops become no-ops effectively; kept for live.
- **Backend-bug assertions**: tests that assert observed live bugs get a mode branch:
  - `catalog.spec.ts`: `_search` ignoring `q` and `price_desc` returning ascending are live bugs. Mock implements correct behaviour. Test asserts correct behaviour in mock, observed behaviour in live, with reason comments citing the bug.
  - `orders.spec.ts`: double-cancel returns 200 live; mock returns error. Branch per mode.
  - `guards.spec.ts`: buyer reaching seller page is an app-router behaviour (same in both modes, UI-side). No branch needed.
  - `reviews.spec.ts`: UI rating-input bug is frontend-only; same assertion both modes. Backend eligibility rules (403/409/400) implemented in mock per section 2.
- **Avatar/image uploads**: mock handlers accept multipart and return success urls; size/type validation stays client-side (UI), identical both modes.

### 5. Cleanup

- Delete `e2e/tests/` (smoke, profile, auth.setup) and `e2e/.auth/` if present. Replace `auth.setup.ts` storage-state flow: unified suite uses `seedAuthCookies`/`loginUI` as today.
- `playwright.config.ts` (legacy) removed or repurposed as the mock-mode config; final decision at implementation: single config file with `E2E_MODE` branching is preferred (one `webServer` for Vite, mock server added when mode=mock).
- `.env.example-e2e` updated to document `E2E_MODE`, `APP_MOCK_API_PORT`, mock API URL.
- CI `.github/workflows/react-vite-ci.yml`: `e2e` job runs `E2E_MODE=mock` suite; `all-cli-checks` unchanged.

### 6. Verification

Per step (same discipline as live rollout):

1. `E2E_MODE=mock npx playwright test --config <config> e2e/live/<spec>.spec.ts` green.
2. `npm run test:e2e:live` still green (live untouched).
3. `npx tsc --noEmit`, `node scripts/check-e2e-comments.mjs`, `node scripts/check-e2e-goto.mjs` clean.
4. Commit per area.

Target: all 62 scenarios pass in both modes. Final step runs full suite in both modes plus CI job update.

## Risks

- Mock fidelity drift: mock implements intended behaviour, live has bugs; per-mode branches must stay documented or tests rot. Mitigation: reason comments + this spec's section 4 list.
- Stateful handler scope is large (section 2 table). Mitigation: implement per spec area in step order (auth → catalog → cart → checkout → orders → account → reviews → wishlist/notifications → seller), green per step.
- Mock-server startup in Playwright `webServer` (second server alongside Vite). Mitigation: mock mode only; port from env; `reuseExistingServer` false under CI.
- Cookie behaviour: mock server is cross-origin (mock port vs Vite port). Existing live tests already seed cookies for both `localhost` and API hostname; mock `Set-Cookie` from login response plus `seedAuthCookies` covers UI-login flows. Verify in Task 1 of implementation (auth spec in mock mode).

## Out of scope

- Running live suite in CI (needs backend services; separate decision).
- Unit-test MSW handlers beyond what e2e needs (existing vitest suite keeps using current fixtures; store additions must not break them).
- Tasks 11–13 of the live rollout spec (seller products/variants/images, promo CRUD, states). Those specs get written once (live-first) and must pass in mock mode too when the mock handlers for their endpoints exist; if not ready, mock run for those files is added in the same step that extends handlers.
