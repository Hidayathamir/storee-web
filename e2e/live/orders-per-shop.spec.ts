import { expect, test } from '@playwright/test';

import {
  api,
  enterApp,
  makeAddress,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
  payOrder,
  type SeededUser,
} from './helpers';

const suffix = makeSuffix();
let first: SeededUser;
let second: SeededUser;
let variantIds: number[] = [];

test.beforeAll(async () => {
  first = await makeUser(`${suffix}a`);
  second = await makeUser(`${suffix}b`);
  const category = await makeCategory(first.token, suffix);
  const lamp = await makeProduct(first.token, `${suffix}a`, category.id, {
    stock: 20,
  });
  const mug = await makeProduct(second.token, `${suffix}b`, category.id, {
    stock: 20,
  });
  variantIds = [lamp.variantId, mug.variantId];
});

async function fillCart(): Promise<{ buyer: SeededUser; addressId: number }> {
  const buyer = await makeUser(makeSuffix());
  const address = await makeAddress(buyer.token);
  for (const variantId of variantIds) {
    await api(
      'POST',
      '/api/cart/items',
      { variant_id: variantId, quantity: 1 },
      buyer.token,
    );
  }
  return { buyer, addressId: address.id };
}

async function checkout(token: string, addressId: number): Promise<number[]> {
  const placed = await api<{ orders: { id: number }[] }>(
    'POST',
    '/api/orders',
    { address_id: addressId },
    token,
  );
  expect(placed.orders).toHaveLength(2);
  return placed.orders.map((o) => o.id);
}

test('checkout at two shops makes two paid orders', async ({ page }) => {
  const { buyer } = await fillCart();
  await enterApp(page, buyer.token);
  await page.evaluate(() => window.location.assign('/app/checkout'));
  await page.getByRole('button', { name: /place order/i }).click();
  await expect(page).toHaveURL(/\/app\/orders$/, { timeout: 15_000 });
  await expect(
    page.getByRole('link', { name: /Order #\d+\s*Paid/ }),
  ).toHaveCount(2);
});

test('cancel ends every order of the checkout', async ({ page }) => {
  const { buyer, addressId } = await fillCart();
  const [one, two] = await checkout(buyer.token, addressId);
  page.on('dialog', (dialog) => dialog.accept());
  await enterApp(page, buyer.token);
  await page.evaluate((id) => window.location.assign(`/app/orders/${id}`), one);
  await expect(page.getByText(/paid together/i)).toBeVisible();
  await page.getByRole('button', { name: /cancel order/i }).click();
  await page.getByRole('button', { name: /yes, cancel/i }).click();
  await expect(page.getByText(/status:\s*cancelled/i)).toBeVisible();
  await page.getByRole('link', { name: `Order #${two}` }).click();
  await expect(page.getByText(/status:\s*cancelled/i)).toBeVisible();
});

test('a seller sees and ships only their own order', async ({ page }) => {
  const { buyer, addressId } = await fillCart();
  const [one, two] = await checkout(buyer.token, addressId);
  await payOrder(buyer.token, one);
  const me = await api<{ id: number }>(
    'GET',
    '/api/users/_current',
    undefined,
    first.token,
  );
  const list = await api<{ items: { id: number }[] }>(
    'GET',
    `/api/orders?seller_id=${me.id}`,
    undefined,
    first.token,
  );
  const own = list.items.some((o) => o.id === one) ? one : two;
  const other = own === one ? two : one;

  await enterApp(page, first.token);
  await page
    .getByRole('link', { name: /seller orders/i })
    .first()
    .click();
  await expect(
    page.getByRole('link', { name: new RegExp(`Order #${other}\\b`) }),
  ).toHaveCount(0);
  await page
    .getByRole('link', { name: new RegExp(`Order #${own}\\b`) })
    .click();
  await expect(page.getByText(/deliver to/i)).toBeVisible();
  await expect(page.getByText(/paid together/i)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /pay now/i })).toHaveCount(0);
  await page.getByRole('button', { name: /ship order/i }).click();
  await expect(page.getByText(/buyer chose/i)).toContainText('JNE REG');
  await page.getByLabel(/tracking number/i).fill('TRK-1');
  await page.getByRole('button', { name: /^ship$/i }).click();
  await expect(
    page
      .getByRole('list', { name: 'Delivery steps' })
      .locator('[aria-current]'),
  ).toContainText('Picked up by the courier');

  const untouched = await api<{ status: string }>(
    'GET',
    `/api/orders/${other}`,
    undefined,
    buyer.token,
  );
  expect(untouched.status).toBe('paid');
});
