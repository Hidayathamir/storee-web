import { expect, test } from '@playwright/test';

import {
  api,
  enterApp,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
  makeVoucher,
  searchAndOpen,
} from './helpers';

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
      variants: [
        { variant_id: product.variantId, flash_price: 90000, flash_stock: 3 },
      ],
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
  await searchAndOpen(page, productName);
  const addBtn = page.getByRole('button', { name: /add to wishlist/i });
  await expect(addBtn).toBeVisible();
  await addBtn.click();
  await expect(
    page.getByRole('button', { name: /remove from wishlist/i }),
  ).toBeVisible({ timeout: 15_000 });

  await page.getByRole('link', { name: /all products/i }).click();
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: /^my account$/i })
    .click();
  await page
    .getByRole('link', { name: /wishlist/i })
    .first()
    .click();
  await expect(page.getByText(productName).first()).toBeVisible();
});

test('reviews summary visible on product detail', async ({ page }) => {
  await page.goto('/');
  await searchAndOpen(page, productName);
  await expect(
    page.locator('#reviews').getByText(/no reviews yet/i),
  ).toBeVisible({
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

test('a product page shows similar products, and the shop page remembers it', async ({
  page,
}) => {
  const sfx = makeSuffix();
  const seller = await makeUser(`p${sfx}`);
  const buyer = await makeUser(`q${sfx}`);
  const category = await makeCategory(seller.token, sfx);
  const first = await makeProduct(seller.token, `one${sfx}`, category.id);
  const second = await makeProduct(seller.token, `two${sfx}`, category.id);
  // The reason so many products are made is because the home page shows its extra rows only when the list has a second page.
  const filler = await makeCategory(seller.token, `f${sfx}`);
  for (let i = 0; i < 24; i += 6)
    await Promise.all(
      Array.from({ length: 6 }, (_, j) =>
        makeProduct(seller.token, `m${i + j}${sfx}`, filler.id),
      ),
    );
  await enterApp(page, buyer.token);
  await page.goto('/');
  await expect(
    page.getByRole('region', { name: 'Recommended for you' }),
  ).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Recently viewed' }),
  ).toBeHidden();
  await searchAndOpen(page, first.name);
  await page
    .getByRole('region', { name: 'You may also like' })
    .getByRole('link', { name: new RegExp(second.name) })
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(second.name);
  await expect(
    page
      .getByRole('region', { name: 'You may also like' })
      .getByRole('link', { name: new RegExp(first.name) }),
  ).toBeVisible();
  await page.goto('/');
  const viewed = page.getByRole('region', { name: 'Recently viewed' });
  await expect(viewed.getByRole('link')).toHaveCount(2);
  await expect(viewed.getByRole('link').first()).toContainText(second.name);
});
