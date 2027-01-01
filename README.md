# storee-web

Frontend for the Storee backend (`../storee`). Separate repo.

Built from [bulletproof-react](https://github.com/alan2207/bulletproof-react) `apps/react-vite` (MIT, see `LICENSE`).
Next.js variants removed. Git history reset.

## Rules for AI / contributors

Read `AGENTS.md` first. Copy existing feature patterns. Do not invent new structure.
Design/API notes: `docs/superpowers/specs/2026-12-24-storee-frontend-design.md`, handoff: `docs/handoff-slice1.md`.

## Stack

React 18 + Vite + TypeScript (strict) + Tailwind + TanStack Query + Zustand + React Router + React Hook Form + Zod + Axios. Tests: Vitest + Testing Library + MSW.

## Run

Requires Node 20-26 (see `.nvmrc` = 22). Backend must run first: `make run-all` in `../storee`.

```bash
cp .env.example .env.local   # VITE_APP_API_URL=http://localhost:23001 (default)
npm install
npm run dev                  # http://localhost:3000
```

`VITE_APP_ENABLE_API_MOCKING=false` uses the real API in dev. Set `true` to use MSW mocks in the browser instead of the backend.

## Verify

```bash
npm run check-types && npm run lint && npm run build
npm test                     # vitest run; on Node 26 prefix NODE_OPTIONS=--localstorage-file=/tmp/ls.json
```

MSW is the test gate: `src/testing/mocks/handlers/*` mirrors the real envelope `{data, paging, error_message, error_detail}`. Live e2e (needs the backend, started with `RATELIMIT_ENABLED=false`, because the tests send more requests than the limits allow): `npm run test:e2e:live` — Playwright spec in `e2e/live/`, config `playwright.live.config.ts`. The tests build the website and open that build, and two spec files run at the same time (`E2E_WORKERS=1` runs them one by one). During work, run only the related files, for example `npm run test:e2e:live -- cart`. Run all files once before a merge: `npm run test:e2e:all` runs them with the mock API and with a separate copy of the real shop, which it starts and removes. It needs Docker and the `storee` project next to this one (or `STOREE_DIR`). Upstream `test-e2e` mock-server specs are stale demo tests and unused.

## Features

### Buyer

- Register/login (username), verify-email, profile (edit + password change).
- Storefront: product search/filter, category filter, flash-sale products.
- Product detail: variant picker, wishlist toggle, reviews.
- Cart, checkout (address + voucher), mock pay/confirm, orders (pay/cancel/complete), addresses CRUD, wishlist, notifications (new ones appear at once, over the same connection as chat).
- Chat with a seller from the product or order page (the product page attaches a product card to the first message); photos are made smaller, without their hidden data, before they are sent; a seller can also write to a buyer from the order page; a user can block or report a chat partner, and an admin reads the reported messages on the "Chat reports" page. A WebSocket tells the page at once that a chat changed; without it the page asks every few seconds. `VITE_APP_API_URL` with `https` uses `wss`.
- Seller balance (`/app/seller/payouts`): held, available and paid out money, a simulated payout to a bank account, and the list of payouts.
- Reviews with stars, text and up to 5 photos, and filters by stars and photos; the seller gets a notification and replies on the product page or on the "Reviews" page (`/app/seller/reviews`). A completed order links to the review form.
- A shop dashboard (`/app/seller`): what the seller must do, the sales of the last 7, 30 or 90 days, and the best products.
- A public shop page (`/shops/:sellerId`): description, rating, followers, products with search and sort, follow and chat. A banned shop shows only that it is closed.
- An admin bans a user from a chat report or a product page, and removes a ban on the "Banned users" page. The login shows the reason of the ban.

### Page rules

- All pages share one navy top bar: search, notifications and cart with a count, orders, account. Account, seller and admin pages add a side menu.
- A wrong link (a product, shop, order or chat that does not exist) says so on the page, without an error message on top.
- A success message removes the old error messages.
- Admin pages tell other users that only an admin can open them.
- A new password ends every login. The page logs this device in again, so only the other devices must log in.
- The price filter turns a wrong order around, and a wrong number in the address is not used.
- On a phone, only the home, product and shop pages have the product search.
- A login or a new account opens the shop, or the page where the user came from. "My account" opens a page with links to everything of the user.
- A user without a product sees "Start selling". The first product opens the shop and the seller menu.
- "Add to cart" stays on the product page and shows a link to the cart. "Buy now" opens the checkout with only this product; the other products stay in the cart.
- The cart shows the products per shop. The buyer checks what to buy now; at the start everything is checked. The checkout gets the chosen items in its address (`?items=1,2`).
- A product that is sold out, or has fewer pieces than the buyer wants, stays in the cart with a red text. It is not in the total and not in the checkout.
- A buyer without an address sees the address form at once, with their own name in it. A phone number must look like 081234567890.
- A new page opens at the top. "Back" returns to the old place in the list.
- A guest who buys logs in first. The chosen product, variant and quantity then go into the cart.
- The checkout lists the vouchers for the cart, the biggest saving first. A voucher that does not work yet says why. A code can still be typed.
- The buyer pays only the total that they saw. When a price changes during the checkout, no order is made: the page shows the new total, and the buyer orders again.
- The buyer chooses card or bank transfer. Both are a test, no real money moves.
- "Confirm receipt", "Cancel order" and all deletes ask first.
- A buyer can cancel an order until the seller ships it, and gets the money back when it was paid. An order that ended has "Buy again".
- Buyers see the options of a variant, not the SKU.
- The buyer picks province, city and district from lists. The names come from [cahyadsn/wilayah](https://github.com/cahyadsn/wilayah) (MIT License, Copyright (c) 2017-2025 Cahya DSN) and are in `src/features/addresses/regions.json`.
- A return request can have 5 photos. Only the buyer, the seller and an admin can open them. An order with a return shows the steps of the return.
- An admin who decides a return must give a reason. The buyer and the seller see it on the order.
- "My orders" has a "Returns" tile. The account page of an admin shows how many disputes and reports wait.
- Without internet, a red bar shows at the top. A tap shows an error at once and is never sent later by itself.
- When the answer to "Place order" gets lost, the checkout looks at the cart. An empty cart means that the order exists, so the buyer goes to "My orders". If not, the buyer stays and can try again.
- A page whose file did not load shows "Try again" and opens by itself when the internet is back.
- Only an answer "not logged in" of the backend ends a login. A server that does not answer never does.
- A refresh that fails keeps the old page.
- "Report" in a chat shows only after the other user wrote to you.
- A payout uses the last bank account again, or another one. The page shows only the last digits of the account.
- An error says what happened in simple words (`src/lib/error-text.ts`). It never shows the text of a server crash.
- Seller forms explain each field that is not clear, and the voucher form shows what buyers will see.
- After a seller creates a voucher, a flash sale or a bundle deal, the form closes and gets empty, and a message says that it worked.
- A flash sale can have more than one product. The form asks for the product first, and says at the field when the price or the stock is wrong.
- The voucher form warns when a small order would be free. A voucher that buyers used shows only its limit and its end.
- A seller can edit a bundle deal until it ends. A running deal keeps its discount and its start, and it can only end earlier. The form shows only what can change.
- A price field shows the dots of the rupiah while you type. "25500" and "25.500" are the same price (`MoneyInput` and `money()`).
- The profile can send the verification link again.
- The product page shows a clock for the flash sale, the units left, and the vouchers of the shop. The shop page shows the vouchers too.
- When a buyer takes more than the flash stock, the product page and the cart say how many have which price.
- The home page shows a "Flash sale" row, also in a small shop.
- On a phone, a tap on a link in the menu closes the menu.
- The side menu has no page that the top bar or "My account" already has: addresses, profile and notifications are there.
- Orange means "buy": prices, sale labels, "Add to cart", "Checkout", "Place order", "Pay now", cart count. Red is for delete, ban and cancel an order only. All other buttons are navy.
- Titles use Rubik; other text uses Inter.
- A small shop (all products on one list page) shows no "Recommended" or "Recently viewed" rows on the home page.
- A product page shows the price under the name (a range until the buyer chooses a variant). Variant buttons show the options; the SKU shows only when several variants have no options.
- "Add to cart" without a chosen variant asks the buyer to choose one. A product with one variant without options shows no choice.
- A chat that starts from an order shows the seller the product. A new variant needs an option name and value; the SKU is optional.
- On a phone, the buttons that filter a list are one row that scrolls. The main button and the price or total stay at the bottom, and filters and seller forms are closed until the user opens them.
- An order shows its steps from paid to received. The last finished step is bold. A seller finds the ship form directly below the steps.
- Seller and admin lists share one row style: photo, title, status, and an action menu. "Price, stock, photos" opens the photos and variants of a product.
- An empty page says what to do next. An error shows a "Try again" button.
- Success and info messages close after 5 seconds; errors and warnings stay.
- On a phone, messages are at the bottom, above the buy button and the keyboard. With an open dialog they are at the top, because the buttons of the dialog are at the bottom.
- After too many requests, the message says how long to wait, for example "Try again in 45 seconds."
- Dates look like `30 Dec 2026, 14:05`.
- The web makes the slug of a product or a category from its name. Users do not see it.

### Seller (`/app/seller/*`, login required)

- Products: create with price, stock and photos in one form (a draft until all of it is saved), delete, image upload, search reindex, variant manager (add/edit/delete).
- Categories, flash sales, vouchers: full CRUD incl. inline edit forms.
- Ship order: courier/tracking form on paid order detail.
- Follows: profile lists sellers followed; follow/unfollow by seller ID (product responses carry no seller ID).

## Future improvements

The owner postponed these. Do not start or suggest them until the owner asks.

- Indonesian text (the site stays in English).
- Accessibility check and fixes.
- Dark mode.

## API facts

- Base URL: `VITE_APP_API_URL` (default `http://localhost:23001`); Swagger at `/swagger/doc.json`.
- Auth: `Authorization: Bearer <token>`, token in `localStorage` key `storee_token` (`src/lib/token.ts`).
- Envelope: `{data, paging, error_message, error_detail}`; list `data` is `{items, next_cursor, has_more}`.
- Money: integer IDR. Order pay: `POST /api/orders/{id}/pay {method}` → token → `POST /api/payments/{id}/confirm?token=`.
- Categories and flash-sales endpoints require auth.
