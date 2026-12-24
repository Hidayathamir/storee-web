# Handoff — after Slice 1 (buyer frontend)

## State

- Slice 1 committed: `feat(store): buyer frontend against live storee API`.
- Spec: `docs/superpowers/specs/2026-12-24-storee-frontend-design.md`.
- Dev server: `npm run dev` on :5173 (vite.config port is 3000; override with `--port 5173`). Backend: `make run-all` in `../storee`, API `http://localhost:23001`, Swagger `/swagger/doc.json`.
- Verified: `check-types`, `lint`, `vitest` (11/11; was 12/12 failing before), `build`, live curl smoke (register/login/current/products/search/cart/orders all 200). Full buy flow verified live earlier via curl (category→product→variant→address→cart→order→pay→confirm).
- `.env.local` / `.env.example`: `VITE_APP_ENABLE_API_MOCKING=false`. Demo features (teams/discussions/comments) and MSW demo db deleted.

## API facts to reuse

- Envelope `{data,paging,error_message,error_detail}`; lists `{items,next_cursor,has_more}`. Axios client unwraps `data`.
- Token in localStorage `storee_token`, header `Bearer`. Login: `POST /api/users/_login {username,password}`.
- Pay flow: `POST /api/orders/{id}/pay {method}` → PaymentResponse.token → `POST /api/payments/{id}/confirm?token=`.
- Categories/flash-sales require auth. Money = integer IDR. Order statuses: pending_payment, paid, shipped, delivered, completed, cancelled, expired.

## Next: Slice 2 (seller)

- Product CRUD + variants + image upload `POST /api/products/{id}/images`.
- Categories CRUD, flash sales, vouchers.
- Ship order `POST /api/orders/{id}/shipments`, reindex `POST /api/products/_reindex`.
- Seller follows UI.
