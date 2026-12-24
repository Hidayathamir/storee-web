# Storee Frontend Design

## Context

- Backend: `/home/hidayat/data-d/myrepo/storee`, Go API on `http://localhost:23001` (`make run-all`).
- Frontend: this repo, bulletproof-react react-vite scaffold. Demo domain is sample code to delete, not extend.
- Slice 1 scope: buyer flow. Seller/admin CRUD is Slice 2, after a context-compaction checkpoint with a short handoff note.

## Verified API contract (live probes, 2026-12-24)

- Swagger: `GET http://localhost:23001/swagger/doc.json`. ~68 endpoints under `/api`.
- Envelope: `{data, paging, error_message, error_detail}`. List data: `{items, next_cursor, has_more}`.
- Auth: `POST /api/users` (register: email*, name*, password* min 12, username*), `POST /api/users/_login` ({username*, password*} -> UserLoginResponse incl. `token` JWT), `GET/PATCH /api/users/_current`, `GET /api/users/_verify_email?token=`. Header `Authorization: Bearer <token>` (raw token also accepted). Token stored in localStorage.
- Public: `GET /api/products` (category_id, status, cursor, limit), `GET /api/products/{id}`, `GET /api/products/_search` (q, category_id, limit, offset), reviews list.
- Auth-required even for reads: categories, flash-sales, cart, addresses, orders, wishlist, notifications.
- Buy flow verified end-to-end live: create category/product/variant → address → `POST /api/cart/items {variant_id*, quantity}` → `POST /api/cart/preview {voucher_code}` → `POST /api/orders {address_id*, voucher_code}` (status `pending_payment`) → `POST /api/orders/{id}/pay {method: mock_card|mock_bank}` returns PaymentResponse with `token` + `payment_url` → confirm via `POST /api/payments/{id}/confirm?token=<token>` (query param; flips order to paid). Then ship (seller), complete via `POST /api/orders/{id}/complete`, cancel via `POST /api/orders/{id}/cancel`.
- Money: integers, Rp-style (backend tests use e.g. 150000). Format as IDR whole units.
- Nullables: `price`, `flash_sale_price`, `voucher_id`, `paid_at`, `read_at`, `email_verified_at`, `parent_id` can be null. `options` on product detail may be empty; cart/order items carry options.

## Slice 1 deliverables

1. API layer: `src/types/api.ts` rewritten to backend DTOs (snake_case wire format kept as-is). `src/lib/token.ts` localStorage token. `src/lib/api-client.ts`: Bearer interceptor, unwrap envelope into `data` (typed), error message from `error_message`/`error_detail`, 401 → clear token + redirect to login only when a token was sent (public endpoints must not loop).
2. Auth: `src/lib/auth.tsx` re-pointed at `/api/users/_login`, `/api/users/_current`. Login by username+password. Register form: name, username, email, password (min 12). Verify-email route reads `?token=` and calls the endpoint. Logout clears local token.
3. Features (one folder each, `api/` with React Query hooks, `components/`):
   - `products`: list (cursor "load more"), search (`_search` with q), detail with variant picker, reviews list + create/update/delete, wishlist toggle.
   - `categories`: tree list for filter/nav.
   - `cart`: get, add, update qty, remove, preview with voucher code.
   - `addresses`: list, create, update, delete, set default.
   - `orders`: list, detail, checkout (address + voucher → create order → pay → confirm), cancel, complete, shipment view.
   - `notifications`: list, unread count, mark read / read-all.
   - `users`: profile read/update (`PATCH /_current`).
4. Routes: landing becomes storefront (product grid + search). `/app` area becomes account area: cart, checkout, orders, addresses, wishlist, notifications, profile. Public product detail at `/products/:id`.
5. Remove demo features `teams`, `discussions`, `comments` and their routes/tests/MSW handlers. Set `VITE_APP_ENABLE_API_MOCKING=false` in `.env.example`; MSW stays available for tests only.
6. DashboardLayout navigation replaced with store links (Home/products, Cart, Orders, Wishlist, Addresses, Notifications, Profile). Badge: cart item count + unread notifications where cheap.

## Non-goals (Slice 2+)

- Seller: product/variant CRUD, image upload (`POST /api/products/{id}/images`), categories CRUD, flash sales, vouchers, ship order (`POST /api/orders/{id}/shipments`), `_reindex`.
- Seller follows UI.

## Verification

- `yarn check-types`, `yarn lint`, `yarn test` per task.
- Live smoke against `http://localhost:23001`: register → login → browse → add to cart → checkout → pay → confirm paid → order visible.
- Empty-catalog state must render cleanly (backend currently has probe data only).

## Risks

- Categories/flash-sales require auth: storefront category nav only after login, or degrade gracefully when 401.
- Order expiry (`expires_at`, 30 min observed): show countdown, handle expired on pay.
- Review creation requires a completed purchase (backend rule): surface backend error message.
