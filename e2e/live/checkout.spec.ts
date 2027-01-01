import { expect, test, type Page } from '@playwright/test';

import {
  chooseRegion,
  adminToken,
  api,
  enterApp,
  makeAddress,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
  makeVoucher,
} from './helpers';

// The reason this spec seeds via the real API is because it drives the real checkout UI against the live backend (npm run test:e2e:live).
const suffix = makeSuffix();
let sellerToken = '';
let productName = '';
let variantId = 0;
test.beforeAll(async () => {
  const seller = await makeUser(suffix);
  sellerToken = seller.token;
  const category = await makeCategory(sellerToken, suffix);
  const product = await makeProduct(sellerToken, suffix, category.id, {
    price: 100000,
    stock: 10,
  });
  productName = product.name;
  variantId = product.variantId;
});

async function seedBuyer(withAddress = true): Promise<string> {
  const buyer = await makeUser(makeSuffix());
  if (withAddress) await makeAddress(buyer.token);
  await api(
    'POST',
    '/api/cart/items',
    { variant_id: variantId, quantity: 1 },
    buyer.token,
  );
  return buyer.token;
}

async function openCheckout(page: Page, buyerToken: string): Promise<void> {
  await enterApp(page, buyerToken);
  await page.getByRole('link', { name: /cart/i }).first().click();
  await expect(page).toHaveURL(/\/app\/cart/, { timeout: 15_000 });
  await page.getByRole('link', { name: /^checkout/i }).click();
  await expect(page.getByRole('heading', { name: /checkout/i })).toBeVisible({
    timeout: 15_000,
  });
}

async function placeOrder(page: Page): Promise<void> {
  // The reason this retries place order is because the backend rate-limits order creation with 429, so resubmitting after backoff matches the store-flow pattern.
  for (let attempt = 0; attempt < 4; attempt++) {
    await page.getByRole('button', { name: /place order/i }).click();
    const ok = await page
      .waitForURL(/\/app\/orders/, { timeout: 8_000 })
      .then(() => true)
      .catch(() => false);
    if (ok) return;
    await page.waitForTimeout(2_500 * (attempt + 1));
  }
  await expect(page).toHaveURL(/\/app\/orders/, { timeout: 15_000 });
}

test('checkout with saved address creates order', async ({ page }) => {
  const buyerToken = await seedBuyer(true);
  await openCheckout(page, buyerToken);
  await placeOrder(page);
  await expect(page.getByText(/paid|pending/i).first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(productName).first()).toBeVisible();
});

test('a new price during the checkout is shown before the buyer pays', async ({
  page,
}) => {
  const buyerToken = await seedBuyer(true);
  const own = makeSuffix();
  const category = await makeCategory(sellerToken, own);
  const product = await makeProduct(sellerToken, own, category.id, {
    price: 50000,
  });
  await api(
    'POST',
    '/api/cart/items',
    { variant_id: product.variantId, quantity: 1 },
    buyerToken,
  );
  await openCheckout(page, buyerToken);
  const button = page.getByRole('button', { name: /place order/i });
  await expect(button).toBeEnabled({ timeout: 15_000 });
  await api(
    'PUT',
    `/api/variants/${product.variantId}`,
    {
      sku: `SKU-${own}`,
      price: 77000,
      options: [{ name: 'Size', value: 'M' }],
    },
    sellerToken,
  );
  await button.click();
  await expect(page.getByText(/the price changed/i)).toBeVisible();
  await expect(page).toHaveURL(/\/app\/checkout/);
  await expect(page.getByText(/77\.000/).first()).toBeVisible();
  const orders = await api<{ items: unknown[] }>(
    'GET',
    '/api/orders',
    undefined,
    buyerToken,
  );
  expect(orders.items ?? []).toHaveLength(0);
  await placeOrder(page);
});

test('checkout without address prompts for address', async ({ page }) => {
  const buyerToken = await seedBuyer(false);
  await openCheckout(page, buyerToken);
  await expect(page.getByText(/no saved address yet/i)).toBeVisible();
  await expect(page.getByLabel(/recipient name/i)).not.toHaveValue('');
  await page.getByLabel(/recipient name/i).fill('E2E Tester');
  await page.getByLabel(/^phone$/i).fill('081234567890');
  await chooseRegion(page);
  await page.getByLabel(/postal code/i).fill('10110');
  await page.getByLabel(/full address/i).fill('Jl. Merdeka 1');
  await page.getByRole('button', { name: /save address/i }).click();
  await expect(page.getByText(/Jl\. Merdeka 1/)).toBeVisible({
    timeout: 15_000,
  });
  await placeOrder(page);
  await expect(page.getByText(/paid|pending/i).first()).toBeVisible({
    timeout: 15_000,
  });
});

test('invalid voucher rejected at checkout', async ({ page }) => {
  const buyerToken = await seedBuyer(true);
  await openCheckout(page, buyerToken);
  await page.getByLabel(/voucher code/i).fill(`NOPE${suffix}`);
  await expect(page.getByText(/this voucher cannot be used/i)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(/voucher applied/i)).toHaveCount(0);
  await expect(page).toHaveURL(/\/app\/checkout/);
});

test('expired voucher rejected', async ({ page }) => {
  // The reason the voucher ends during the test is because the server refuses a new voucher that already ended.
  await expect(
    makeVoucher(sellerToken, `${suffix}old`, {
      expires_at: new Date(Date.now() - 60_000).toISOString(),
    }),
  ).rejects.toThrow(/must end in the future/);
  const end = Date.now() + 5000;
  const voucher = await makeVoucher(sellerToken, `${suffix}exp`, {
    expires_at: new Date(end).toISOString(),
  });
  const buyerToken = await seedBuyer(true);
  await openCheckout(page, buyerToken);
  await expect.poll(() => Date.now()).toBeGreaterThan(end + 1000);
  await page.getByLabel(/voucher code/i).fill(voucher.code);
  await expect(page.getByText(/this voucher cannot be used/i)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(/voucher applied/i)).toHaveCount(0);
});

test('voucher below min spend rejected', async ({ page }) => {
  const voucher = await makeVoucher(sellerToken, `${suffix}min`, {
    min_spend: 999999,
  });
  const buyerToken = await seedBuyer(true);
  await openCheckout(page, buyerToken);
  await page.getByLabel(/voucher code/i).fill(voucher.code);
  await expect(page.getByText(/this voucher cannot be used/i)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(/voucher applied/i)).toHaveCount(0);
});

test('valid voucher applies discount (regression)', async ({ page }) => {
  const voucher = await makeVoucher(sellerToken, `${suffix}ok`);
  const buyerToken = await seedBuyer(true);
  await openCheckout(page, buyerToken);
  await page.getByLabel(/voucher code/i).fill(voucher.code);
  await expect(
    page.getByText(/voucher applied — you save rp\s?10\.000/i),
  ).toBeVisible({ timeout: 15_000 });
  await placeOrder(page);
  await expect(page.getByText(/paid|pending/i).first()).toBeVisible({
    timeout: 15_000,
  });
});

test('buyer chooses a courier and pays its price', async ({ page }) => {
  const buyerToken = await seedBuyer(true);
  await openCheckout(page, buyerToken);
  await expect(page.getByRole('radio', { name: /jne reg/i })).toBeChecked();
  await expect(page.getByText(/rp\s?112\.000/i)).toBeVisible();
  await page.getByRole('radio', { name: /sicepat halu/i }).check();
  await expect(page.getByText(/rp\s?109\.000/i)).toBeVisible();
  await placeOrder(page);
  await expect(page.getByText(/shipping \(sicepat halu\)/i)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(/rp\s?109\.000/i).first()).toBeVisible();
});

test('a free shipping code combines with a voucher', async ({ page }) => {
  const free = await makeVoucher(await adminToken(), `${suffix}free`, {
    discount_type: 'shipping',
    discount_value: 5000,
  });
  const voucher = await makeVoucher(sellerToken, `${suffix}both`);
  const buyerToken = await seedBuyer(true);
  await openCheckout(page, buyerToken);
  await page.getByLabel(/voucher code/i).fill(free.code);
  await expect(page.getByText(/this voucher cannot be used/i)).toBeVisible();
  await page.getByLabel(/voucher code/i).fill(voucher.code);
  await page.getByLabel(/free shipping code/i).fill(free.code);
  await expect(
    page.getByText(/voucher applied — you save rp\s?10\.000/i),
  ).toBeVisible();
  await expect(
    page.getByText(/free shipping applied — you save rp\s?5\.000/i),
  ).toBeVisible();
  await placeOrder(page);
  await expect(page.getByText(/-rp\s?5\.000/i)).toBeVisible();
});
