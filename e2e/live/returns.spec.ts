import { expect, test, type Page } from '@playwright/test';

import {
  adminToken,
  api,
  enterApp,
  makeAddress,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
  payOrder,
  placeOrder,
  type SeededUser,
} from './helpers';

const suffix = makeSuffix();
let seller: SeededUser;
let variantId = 0;

const PHOTO = {
  name: 'broken.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  ),
};

test.beforeAll(async () => {
  seller = await makeUser(suffix);
  const category = await makeCategory(seller.token, suffix);
  const product = await makeProduct(seller.token, suffix, category.id, {
    stock: 20,
  });
  variantId = product.variantId;
});

async function shippedOrder(): Promise<{ buyer: SeededUser; id: number }> {
  const buyer = await makeUser(makeSuffix());
  const address = await makeAddress(buyer.token);
  await api(
    'POST',
    '/api/cart/items',
    { variant_id: variantId, quantity: 1 },
    buyer.token,
  );
  const { id } = await placeOrder(buyer.token, address.id);
  await payOrder(buyer.token, id);
  await api(
    'POST',
    `/api/orders/${id}/shipments`,
    { courier: 'JNE', tracking_number: 'TRK-1' },
    seller.token,
  );
  return { buyer, id };
}

async function openOrder(page: Page, token: string, id: number) {
  await page.context().clearCookies();
  await enterApp(page, token);
  await page.evaluate(
    (orderId) => window.location.assign(`/app/orders/${orderId}`),
    id,
  );
  await expect(page.getByText(/status:/i).first()).toBeVisible();
}

test('buyer asks for a return and the seller refunds it', async ({ page }) => {
  const { buyer, id } = await shippedOrder();
  page.on('dialog', (dialog) => dialog.accept());
  await openOrder(page, buyer.token, id);
  await page.getByRole('button', { name: /return and refund/i }).click();
  await page.getByLabel(/reason/i).selectOption('damaged');
  await page.getByLabel(/what is wrong/i).fill('The glass is broken');
  await page.getByLabel(/photos of the problem/i).setInputFiles(PHOTO);
  await page.getByRole('button', { name: /send request/i }).click();
  await expect(page.getByText(/seller must answer/i)).toBeVisible();

  await openOrder(page, seller.token, id);
  await expect(page.getByText(/the glass is broken/i)).toBeVisible();
  const photo = page.getByAltText('Return, 1 of 1');
  await expect(photo).toBeVisible();
  // The reason the size is checked is because a photo that the API refuses is still in the page.
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await page.getByRole('button', { name: /approve refund/i }).click();
  await page.getByRole('button', { name: /yes, refund/i }).click();
  await expect(page.getByText(/status:\s*refunded/i)).toBeVisible();
  await expect(page.getByText(/went back to the buyer/i)).toBeVisible();
});

test('an admin decides a disputed return', async ({ page }) => {
  const { buyer, id } = await shippedOrder();
  await api(
    'POST',
    `/api/orders/${id}/return`,
    { reason: 'other', detail: '' },
    buyer.token,
  );
  page.on('dialog', (dialog) => dialog.accept());
  await openOrder(page, seller.token, id);
  await page.getByRole('button', { name: /dispute/i }).click();
  await page.getByLabel(/not agree/i).fill('It was fine');
  await page.getByRole('button', { name: /send dispute/i }).click();
  await expect(page.getByText(/storee decides/i)).toBeVisible();

  await page.context().clearCookies();
  await enterApp(page, await adminToken());
  await page
    .getByRole('link', { name: /all orders/i })
    .first()
    .click();
  await page.getByRole('link', { name: new RegExp(`Order #${id}\\b`) }).click();
  await page.getByRole('button', { name: /reject return/i }).click();
  await page.getByLabel(/^reason/i).fill('No damage to see');
  await page.getByRole('button', { name: /reject return/i }).click();
  await expect(page.getByText(/status:\s*completed/i)).toBeVisible();
  await expect(page.getByText(/rejected by storee/i)).toBeVisible();
  await page.context().clearCookies();
  await openOrder(page, buyer.token, id);
  await expect(page.getByText('Storee: No damage to see')).toBeVisible();
});

test('the seller gets the money after the receipt', async ({ page }) => {
  const { buyer, id } = await shippedOrder();
  await openOrder(page, seller.token, id);
  await page
    .getByRole('link', { name: /seller orders/i })
    .first()
    .click();
  await expect(
    page.getByRole('link', { name: /available.*held/i }),
  ).toBeVisible();
  const before = await api<{ held: number; released: number }>(
    'GET',
    '/api/orders/_balance',
    undefined,
    seller.token,
  );
  await openOrder(page, buyer.token, id);
  await page.getByRole('button', { name: /confirm receipt/i }).click();
  await page.getByRole('button', { name: /yes, i have it/i }).click();
  await expect(page.getByText(/status:\s*completed/i)).toBeVisible();
  const after = await api<{ held: number; released: number }>(
    'GET',
    '/api/orders/_balance',
    undefined,
    seller.token,
  );
  expect(after.released).toBeGreaterThan(before.released);
  expect(after.held).toBeLessThan(before.held);
  expect(after.held + after.released).toBe(before.held + before.released);

  await enterApp(page, seller.token);
  await page.getByRole('link', { name: 'Balance' }).first().click();
  await expect(page.getByText('No payouts yet')).toBeVisible();
  await page.getByLabel('Amount').fill('10000');
  await page.getByLabel('Bank').fill('BCA');
  await page.getByLabel('Account number').fill('0012345678');
  await page.getByLabel('Account holder').fill('Shop Owner');
  await page.getByRole('button', { name: 'Pay out' }).click();
  await expect(page.getByText('BCA ••••5678').first()).toBeVisible();
  await expect(page.getByText(/10[.,]000 paid out/)).toBeVisible();

  await page.getByLabel('Amount').fill('11000');
  await page.getByRole('button', { name: 'Pay out' }).click();
  await expect(page.getByText(/21[.,]000 paid out/)).toBeVisible();
});
