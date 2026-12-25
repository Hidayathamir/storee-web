import { expect, test } from '@playwright/test';

import { api, enterApp, loginUI, makeAddress, makeCategory, makeProduct, makeSuffix, makeUser, makeVoucher, PASSWORD } from './helpers';

// The reason this spec seeds via the real API is because it drives the real UI against the live backend (npm run test:e2e:live, VITE_APP_API_URL default http://localhost:23001; workers=2, each file seeds its own user).


const suffix = makeSuffix();
let token = '';
let productName = '';
let voucherCode = '';

test.beforeAll(async () => {
  const user = await makeUser(suffix);
  token = user.token;

  const category = await makeCategory(token, suffix);
  const product = await makeProduct(token, suffix, category.id);
  productName = product.name;

  const voucher = await makeVoucher(token, suffix);
  voucherCode = voucher.code;

  const starts = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const ends = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  await api(
    'POST',
    '/api/flash-sales',
    {
      name: `Sale ${suffix}`,
      starts_at: starts,
      ends_at: ends,
      variants: [{ variant_id: product.variantId, flash_price: 90000, flash_stock: 3 }],
    },
    token,
  );
});


test('search finds seeded product', async ({ page }) => {
  await page.goto('/');
  await page.getByPlaceholder(/search products/i).fill(productName);
  await page.getByRole('button', { name: /^search$/i }).click();
  await expect(
    page.getByRole('link', { name: new RegExp(productName) }).first(),
  ).toBeVisible();
});

test('wishlist toggle from product detail', async ({ page }) => {
  await enterApp(page, token);
  await page
    .getByRole('link', { name: /^store$/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/products/, { timeout: 15_000 });
  await page
    .getByRole('link', { name: new RegExp(productName) })
    .first()
    .click();
  const addBtn = page.getByRole('button', { name: /add to wishlist/i });
  await expect(addBtn).toBeVisible();
  await addBtn.click();
  await expect(
    page.getByRole('button', { name: /remove from wishlist/i }),
  ).toBeVisible({ timeout: 15_000 });

  await page.getByRole('link', { name: /all products/i }).click();
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: /^dashboard$/i })
    .click();
  await page
    .getByRole('link', { name: /wishlist/i })
    .first()
    .click();
  await expect(page.getByText(productName).first()).toBeVisible();
});

test('reviews summary visible on product detail', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('link', { name: new RegExp(productName) })
    .first()
    .click();
  await expect(page.getByText(/average rating:/i)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(/reviews/i).first()).toBeVisible();
});

test('seller flash sales and vouchers pages render', async ({ page }) => {
  await enterApp(page, token);
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: /flash sales/i })
    .click();
  await expect(page.getByText(/create flash sale/i)).toBeVisible({
    timeout: 15_000,
  });
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: /vouchers/i })
    .click();
  await expect(page.getByText(/create voucher/i)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(voucherCode).first()).toBeVisible();
});
