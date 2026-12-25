import { expect, test } from '@playwright/test';

import {
  api,
  enterApp,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
} from './helpers';

// The reason this spec seeds via the real API is because it drives the real product detail UI against the live backend (npm run test:e2e:live).
const suffix = makeSuffix();
let token = '';
let productName = '';
test.beforeAll(async () => {
  const user = await makeUser(suffix);
  token = user.token;
  const category = await makeCategory(token, suffix);
  const product = await makeProduct(token, suffix, category.id, {
    price: 100000,
    stock: 5,
  });
  productName = product.name;
  await api(
    'POST',
    `/api/products/${product.id}/variants`,
    {
      sku: `SKU-${suffix}-XL`,
      price: 150000,
      stock: 3,
      options: [{ name: 'Size', value: 'XL' }],
    },
    token,
  );
  await api(
    'POST',
    `/api/products/${product.id}/variants`,
    {
      sku: `SKU-${suffix}-OOS`,
      price: 180000,
      stock: 0,
      options: [{ name: 'Size', value: 'XXL' }],
    },
    token,
  );
});

async function openDetail(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page
    .getByRole('link', { name: new RegExp(productName) })
    .first()
    .click();
  await expect(
    page.getByRole('button', { name: /add to cart/i }),
  ).toBeVisible();
}

test('variant switch updates price and stock', async ({ page }) => {
  await openDetail(page);
  await expect(page.getByRole('button', { name: /-xl/i })).toBeVisible();
  await page.getByRole('button', { name: /-xl/i }).click();
  await page.getByLabel(/qty/i).fill('2');
  // The reason this asserts the doubled total is because the 150000 price already appears on the variant button, so only the qty-scaled total proves the switch applied.
  await expect(page.getByText(/Rp\s?300\.000/).first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(
    page.getByRole('button', { name: /add to cart/i }),
  ).toBeEnabled();
});

test('add to cart with quantity succeeds', async ({ page }) => {
  const buyer = await makeUser(makeSuffix());
  await enterApp(page, buyer.token);
  await page
    .getByRole('link', { name: /^store$/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/products/, { timeout: 15_000 });
  await page
    .getByRole('link', { name: new RegExp(productName) })
    .first()
    .click();
  await page.getByRole('button', { name: /stock 5/i }).click();
  await page.getByLabel(/qty/i).fill('2');
  await page.getByRole('button', { name: /add to cart/i }).click();
  await expect(page).toHaveURL(/\/app\/cart/, { timeout: 15_000 });
  await expect(page.getByText(productName).first()).toBeVisible();
});

test('out-of-stock variant cannot be added', async ({ page }) => {
  const buyer = await makeUser(makeSuffix());
  await enterApp(page, buyer.token);
  await page
    .getByRole('link', { name: /^store$/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/products/, { timeout: 15_000 });
  await page
    .getByRole('link', { name: new RegExp(productName) })
    .first()
    .click();
  const oosButton = page.getByRole('button', { name: /-oos/i });
  await expect(oosButton).toBeVisible();
  await expect(oosButton).toBeDisabled();
  await expect(
    page.getByRole('button', { name: /add to cart/i }),
  ).toBeDisabled();
  // The reason this goes via All products then Dashboard is because the product detail page has no cart or Main navigation, so the cart is reached from the app layout.
  await page.getByRole('link', { name: /all products/i }).click();
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: /^dashboard$/i })
    .click();
  await page.getByRole('link', { name: /cart/i }).first().click();
  await expect(page).toHaveURL(/\/app\/cart/);
  await expect(page.getByText(/your cart is empty/i)).toBeVisible({
    timeout: 15_000,
  });
});

test('quantity greater than stock rejected', async ({ page }) => {
  await openDetail(page);
  await page.getByRole('button', { name: /stock 5/i }).click();
  const qty = page.getByLabel(/qty/i);
  await qty.fill('99');
  // The reason this asserts the clamped value instead of an error is because the quantity input caps at available stock (5), so over-stock input never reaches the cart.
  await expect(qty).toHaveValue('5');
});

test('quantity 1 minimum boundary', async ({ page }) => {
  const buyer = await makeUser(makeSuffix());
  await enterApp(page, buyer.token);
  await page
    .getByRole('link', { name: /^store$/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/products/, { timeout: 15_000 });
  await page
    .getByRole('link', { name: new RegExp(productName) })
    .first()
    .click();
  await page.getByRole('button', { name: /stock 5/i }).click();
  const qty = page.getByLabel(/qty/i);
  await expect(qty).toHaveValue('1');
  await qty.fill('0');
  await expect(qty).toHaveValue('1');
  await page.getByRole('button', { name: /add to cart/i }).click();
  await expect(page).toHaveURL(/\/app\/cart/, { timeout: 15_000 });
  await expect(page.getByText(productName).first()).toBeVisible();
});
