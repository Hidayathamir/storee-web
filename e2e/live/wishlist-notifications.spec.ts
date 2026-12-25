import { expect, test, type Page } from '@playwright/test';

import {
  api,
  enterApp,
  makeAddress,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
  type SeededUser,
} from './helpers';

// The reason this spec seeds via the real API is because it drives the real wishlist and notification UI against the live backend (npm run test:e2e:live).
const suffix = makeSuffix();
let seller: SeededUser;
let productId = 0;
let productName = '';
let variantId = 0;
test.beforeAll(async () => {
  seller = await makeUser(suffix);
  const category = await makeCategory(seller.token, suffix);
  const product = await makeProduct(seller.token, suffix, category.id, {
    stock: 20,
  });
  productId = product.id;
  productName = product.name;
  variantId = product.variantId;
});

// The reason this seeds a full purchase via API is because notifications are emitted for order lifecycle events, so buyer and seller both receive records to assert on.
async function seedPaidOrder(): Promise<{
  buyer: SeededUser;
  orderId: number;
}> {
  const buyer = await makeUser(makeSuffix());
  const address = await makeAddress(buyer.token);
  await api(
    'POST',
    '/api/cart/items',
    { variant_id: variantId, quantity: 1 },
    buyer.token,
  );
  const order = await api<{ id: number }>(
    'POST',
    '/api/orders',
    { address_id: address.id },
    buyer.token,
  );
  const payment = await api<{ id: number; token: string }>(
    'POST',
    `/api/orders/${order.id}/pay`,
    { method: 'mock_card' },
    buyer.token,
  );
  await api(
    'POST',
    `/api/payments/${payment.id}/confirm?token=${encodeURIComponent(payment.token)}`,
    {},
    buyer.token,
  );
  return { buyer, orderId: order.id };
}

async function openWishlist(page: Page, token: string): Promise<void> {
  await enterApp(page, token);
  await page
    .getByRole('link', { name: /wishlist/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/app\/wishlist/, { timeout: 15_000 });
}

test('wishlist page lists toggled product', async ({ page }) => {
  const buyer = await makeUser(makeSuffix());
  await api('POST', `/api/products/${productId}/wishlist`, {}, buyer.token);
  await openWishlist(page, buyer.token);
  await expect(page.getByText(productName).first()).toBeVisible({
    timeout: 15_000,
  });
});

test('remove from wishlist page updates list', async ({ page }) => {
  const buyer = await makeUser(makeSuffix());
  await api('POST', `/api/products/${productId}/wishlist`, {}, buyer.token);
  await openWishlist(page, buyer.token);
  await expect(page.getByText(productName).first()).toBeVisible({
    timeout: 15_000,
  });
  await page
    .getByRole('button', { name: /^remove$/i })
    .first()
    .click();
  await expect(page.getByText(/wishlist is empty/i)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(productName)).toHaveCount(0);
});

test('unread badge reflects notifications', async ({ page }) => {
  const { buyer } = await seedPaidOrder();
  // The reason this polls the unread-count API before opening the page is because the sidebar badge query is cached on load, so the API poll proves delivery before the UI check.
  await expect
    .poll(
      async () => {
        const data = await api<{ unread_count: number }>(
          'GET',
          '/api/notifications/unread-count',
          undefined,
          buyer.token,
        );
        return data.unread_count;
      },
      { timeout: 120_000 },
    )
    .toBeGreaterThan(0);
  await enterApp(page, buyer.token);
  const nav = page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: /notifications/i })
    .first();
  await expect(nav).toContainText(/[1-9]/);
});

test('mark one and mark all read clears badge', async ({ page }) => {
  // The reason this seeds two paid orders is because mark-all must stay enabled after marking one read, so at least two unread notifications are required.
  const first = await seedPaidOrder();
  await api(
    'POST',
    '/api/cart/items',
    { variant_id: variantId, quantity: 1 },
    first.buyer.token,
  );
  const secondOrder = await api<{ id: number }>(
    'POST',
    '/api/orders',
    {
      address_id: (
        await api<{ id: number }[]>(
          'GET',
          '/api/addresses',
          undefined,
          first.buyer.token,
        )
      )[0].id,
    },
    first.buyer.token,
  );
  const secondPayment = await api<{ id: number; token: string }>(
    'POST',
    `/api/orders/${secondOrder.id}/pay`,
    { method: 'mock_card' },
    first.buyer.token,
  );
  await api(
    'POST',
    `/api/payments/${secondPayment.id}/confirm?token=${encodeURIComponent(secondPayment.token)}`,
    {},
    first.buyer.token,
  );
  const buyer = first.buyer;
  expect(secondOrder.id).toBeGreaterThan(0);
  // The reason this waits for API delivery first is because the notifications page query is cached on load, so opening early would show a stale empty list.
  await expect
    .poll(
      async () => {
        const data = await api<{ unread_count: number }>(
          'GET',
          '/api/notifications/unread-count',
          undefined,
          buyer.token,
        );
        return data.unread_count;
      },
      { timeout: 120_000 },
    )
    .toBeGreaterThanOrEqual(2);
  await enterApp(page, buyer.token);
  await page
    .getByRole('link', { name: /notifications/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/app\/notifications/, { timeout: 15_000 });
  // The reason this reloads once is because the first paint can serve the cached empty list from before delivery, so a fresh fetch shows the unread items.
  await page.reload();
  await expect(page.getByText(/[1-9]\d* unread/)).toBeVisible({
    timeout: 120_000,
  });
  const markButtons = page.getByRole('button', { name: /mark read/i });
  const before = await markButtons.count();
  expect(before).toBeGreaterThan(0);
  await markButtons.first().click();
  await expect.poll(async () => markButtons.count()).toBeLessThan(before);
  await page.getByRole('button', { name: /mark all read/i }).click();
  await expect(page.getByText(/^0 unread$/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: /^mark read$/i })).toHaveCount(
    0,
  );
});

test('notification click opens order detail', async ({ page }) => {
  const { buyer, orderId } = await seedPaidOrder();
  // The reason this waits for API delivery first is because the notifications page query is cached on load, so opening early would show a stale empty list.
  await expect
    .poll(
      async () => {
        const data = await api<{ unread_count: number }>(
          'GET',
          '/api/notifications/unread-count',
          undefined,
          buyer.token,
        );
        return data.unread_count;
      },
      { timeout: 120_000 },
    )
    .toBeGreaterThan(0);
  await enterApp(page, buyer.token);
  await page
    .getByRole('link', { name: /notifications/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/app\/notifications/, { timeout: 15_000 });
  await expect(page.getByText(/unread/)).toBeVisible({ timeout: 120_000 });
  const viewOrder = page.getByRole('link', { name: /view order/i }).first();
  await expect(viewOrder).toBeVisible({ timeout: 120_000 });
  await viewOrder.click();
  await expect(page).toHaveURL(new RegExp(`/app/orders/${orderId}`), {
    timeout: 15_000,
  });
});
