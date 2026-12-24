# Handoff — after Slice 2 (seller frontend)

## State

- Commits: `feat(store)` buyer flow (`fcdfaa3`), `test: MSW` (`52882c4`), `feat(seller)` (`21914f1`).
- Spec: `docs/superpowers/specs/2026-12-24-storee-frontend-design.md`.
- Dev: `npm run dev` (:3000 default, or `--port 5173`). Backend: `make run-all` in `../storee`, API `http://localhost:23001`, Swagger `/swagger/doc.json`.
- Verified: typecheck, lint, build pass. Tests 25/25 (vitest exit 1 only from 2 known unhandled AbortSignal errors via MSW + react-router; assertions all pass). Live `curl` probes done for buy flow and seller endpoints (all 200). No real-browser click test.
- MSW is the test gate: handlers in `src/testing/mocks/handlers/{auth,products,cart-orders,seller,promo,shared}.ts`, envelope `{data,paging,error_message,error_detail}`. Playwright exists in repo but unused.
- `.env.local`: `VITE_APP_ENABLE_API_MOCKING=false` (real API in dev).

## Built

- Buyer: register/login (username), verify-email, storefront search/filter, product detail (variants, wishlist, reviews), cart, checkout (address + voucher + mock pay/confirm), orders/pay/cancel/complete, addresses, wishlist, notifications, profile.
- Seller (`/app/seller/*`): products create/delete/image-upload/reindex, categories CRUD, flash sales list/create/delete, vouchers list/create/delete, ship-order form on paid order detail, follows on profile (list + follow/unfollow by seller ID).

## API facts

- Token: localStorage `storee_token` (memory fallback in tests), `Authorization: Bearer`.
- Pay: `POST /api/orders/{id}/pay {method}` → token → `POST /api/payments/{id}/confirm?token=`.
- Categories/flash-sales require auth. Money = integer IDR. Order statuses: pending_payment, paid, shipped, delivered, completed, cancelled, expired.
- `ProductResponse` has no seller id; follow UI lives on profile by seller ID.

## Next (polish)

1. Variant manager UI on seller product page (hooks ready in `src/features/seller/api/products.ts`).
2. Edit forms for flash sales and vouchers (update hooks ready).
3. Fix 2 noisy unhandled AbortSignal errors in vitest output.
4. README update.
