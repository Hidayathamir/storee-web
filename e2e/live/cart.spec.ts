import { expect, test, type Page } from '@playwright/test';

import {
  api,
  enterApp,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
} from './helpers';

// The reason this spec seeds via the real API is because it drives the real cart UI against the live backend (npm run test:e2e:live).
const suffix = makeSuffix();
let token = '';
let productName = '';
let variantId = 0;
test.beforeAll(async () => {
  const user = await makeUser(suffix);
  token = user.token;
  const category = await makeCategory(token, suffix);
  const product = await makeProduct(token, suffix, category.id, {
    price: 100000,
    stock: 5,
  });
  productName = product.name;
  variantId = product.variantId;
});

async function seedCart(quantity: number): Promise<string> {
  const buyer = await makeUser(makeSuffix());
  await api(
    'POST',
    '/api/cart/items',
    { variant_id: variantId, quantity },
    buyer.token,
  );
  return buyer.token;
}

async function openCart(page: Page, buyerToken: string): Promise<void> {
  await enterApp(page, buyerToken);
  await page.getByRole('link', { name: /cart/i }).first().click();
  await expect(page).toHaveURL(/\/app\/cart/, { timeout: 15_000 });
  await expect(page.getByText(productName).first()).toBeVisible({
    timeout: 15_000,
  });
}

test('increase and decrease quantity updates total', async ({ page }) => {
  const buyerToken = await seedCart(2);
  await openCart(page, buyerToken);
  await expect(page.getByText(/total:\s*rp\s?200\.000/i)).toBeVisible();
  const qty = page.getByLabel(/quantity/i);
  await qty.fill('3');
  await qty.press('Tab');
  await expect(page.getByText(/total:\s*rp\s?300\.000/i)).toBeVisible({
    timeout: 15_000,
  });
  await page.getByLabel(/quantity/i).fill('1');
  await page.getByLabel(/quantity/i).press('Tab');
  await expect(page.getByText(/total:\s*rp\s?100\.000/i)).toBeVisible({
    timeout: 15_000,
  });
});

test('the plus and minus buttons change the quantity', async ({ page }) => {
  const buyerToken = await seedCart(1);
  await openCart(page, buyerToken);
  const more = page.getByRole('button', { name: 'One more' });
  const less = page.getByRole('button', { name: 'One less' });
  await expect(less).toBeDisabled();
  await more.click();
  await more.click();
  await expect(page.getByLabel(/quantity/i)).toHaveValue('3');
  await expect(page.getByText(/total:\s*rp\s?300\.000/i)).toBeVisible();
  await less.click();
  await expect(page.getByText(/total:\s*rp\s?200\.000/i)).toBeVisible();
  await expect(page.getByLabel(/quantity/i)).toHaveValue('2');
});

test('quantity below 1 rejected or clamped', async ({ page }) => {
  const buyerToken = await seedCart(2);
  await openCart(page, buyerToken);
  const qty = page.getByLabel(/quantity/i);
  await qty.fill('0');
  await qty.press('Tab');
  // The reason this asserts clamping to 1 is because the cart quantity handler forces values below 1 back to 1 on blur, so the item stays at quantity 1.
  await expect(page.getByLabel(/quantity/i)).toHaveValue('1', {
    timeout: 15_000,
  });
  await expect(page.getByText(/total:\s*rp\s?100\.000/i)).toBeVisible({
    timeout: 15_000,
  });
});

test('remove item empties cart', async ({ page }) => {
  const buyerToken = await seedCart(1);
  await openCart(page, buyerToken);
  await page.getByRole('button', { name: /^remove$/i }).click();
  await expect(page.getByText(/your cart is empty/i)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(productName)).toHaveCount(0);
});

test('cart persists after reload', async ({ page }) => {
  const buyerToken = await seedCart(2);
  await openCart(page, buyerToken);
  await page.reload();
  await expect(page.getByText(productName).first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(/total:\s*rp\s?200\.000/i)).toBeVisible();
});

test('checkout from empty cart blocked', async ({ page }) => {
  const buyer = await makeUser(makeSuffix());
  await enterApp(page, buyer.token);
  await page.getByRole('link', { name: /cart/i }).first().click();
  await expect(page).toHaveURL(/\/app\/cart/, { timeout: 15_000 });
  await expect(page.getByText(/your cart is empty/i)).toBeVisible({
    timeout: 15_000,
  });
  // The reason this asserts absence instead of a blocked click is because the Checkout link only renders when the cart has items, so an empty cart exposes no checkout path.
  await expect(page.getByRole('button', { name: /checkout/i })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /checkout/i })).toHaveCount(0);
});
