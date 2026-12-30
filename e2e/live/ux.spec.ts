import { expect, test } from '@playwright/test';

import {
  api,
  enterApp,
  makeAddress,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
  PASSWORD,
  searchAndOpen,
  waitSearchable,
} from './helpers';

const PHONE = { width: 390, height: 844 };

const seedShop = async () => {
  const suffix = makeSuffix();
  const seller = await makeUser(suffix);
  const buyer = await makeUser(`b${suffix}`);
  const category = await makeCategory(seller.token, suffix);
  const product = await makeProduct(seller.token, suffix, category.id);
  return { suffix, seller, buyer, product };
};

test('a guest keeps the choice through the login and pays', async ({
  page,
}) => {
  const { buyer, product } = await seedShop();
  await makeAddress(buyer.token);
  await page.setViewportSize(PHONE);
  await page.goto('/');
  await searchAndOpen(page, product.name);
  await page.getByRole('button', { name: 'Buy now' }).click();
  await expect(page.getByText(/we keep your choice/i)).toBeVisible();
  await page.getByLabel(/username/i).fill(buyer.username);
  await page.getByLabel(/password/i).fill(PASSWORD);
  await page.getByRole('button', { name: /^log in$/i }).click();

  await expect(page).toHaveURL(/\/app\/checkout/, { timeout: 20_000 });
  await page.getByLabel('Bank transfer').check();
  const place = page.getByRole('button', { name: /place order/i });
  await expect(place).toBeEnabled({ timeout: 15_000 });
  await place.click();
  await expect(page).toHaveURL(/\/app\/orders\/\d+/, { timeout: 20_000 });
  await expect(page.getByText(/status:\s*paid/i)).toBeVisible();
  await expect(page.getByPlaceholder(/search products/i)).toBeHidden();

  await page.getByRole('button', { name: /cancel order/i }).click();
  await page.getByRole('button', { name: /yes, cancel/i }).click();
  await expect(page.getByText(/went back to you/i)).toBeVisible();
  await page.getByRole('button', { name: /buy again/i }).click();
  await expect(page).toHaveURL(/\/app\/cart/);
  await expect(page.getByText(product.name).first()).toBeVisible();
});

test('a login without a target opens the shop', async ({ page }) => {
  const buyer = await makeUser(makeSuffix());
  await page.goto('/');
  await page.getByRole('link', { name: 'Log in' }).first().click();
  await page.getByLabel(/username/i).fill(buyer.username);
  await page.getByLabel(/password/i).fill(PASSWORD);
  await page.getByRole('button', { name: /^log in$/i }).click();
  await expect(page).toHaveURL(/\/products$/, { timeout: 20_000 });
});

test('a new user opens a shop with one form', async ({ page }) => {
  const { suffix } = await seedShop();
  const user = await makeUser(`n${suffix}`);
  const name = `Lamp ${suffix}`;
  await enterApp(page, user.token);
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Start selling' })
    .click();
  await expect(
    page.getByText(/create your first product/i).first(),
  ).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Price (Rp)').fill('45000');
  await page.getByLabel('Stock', { exact: true }).fill('7');
  await page.getByLabel(/^photos/i).setInputFiles({
    name: 'lamp.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64',
    ),
  });
  await page.getByRole('button', { name: /^create$/i }).click();
  await expect(page.getByText('Required', { exact: true })).toBeVisible();
  await page.getByLabel('Category').selectOption({ index: 1 });
  await page.getByRole('button', { name: /^create$/i }).click();
  await expect(page.getByText('Your product is for sale')).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(/Rp\s45\.000/).first()).toBeVisible();
  await expect(
    page.getByRole('link', { name: /shop dashboard/i }),
  ).toBeVisible();
  await waitSearchable(name);
  await page.goto('/');
  await searchAndOpen(page, name);
  await expect(page.getByRole('img', { name })).toBeVisible();
  await expect(page.getByText('7 in stock')).toBeVisible();
});

test('the checkout shows the vouchers of the cart', async ({ page }) => {
  const { suffix, seller, buyer, product } = await seedShop();
  await makeAddress(buyer.token);
  const code = `PICK${suffix}`.toUpperCase();
  await api(
    'POST',
    '/api/vouchers',
    {
      code,
      discount_type: 'amount',
      discount_value: 1000,
      min_spend: 0,
      usage_limit: 5,
      expires_at: new Date(Date.now() + 86_400_000).toISOString(),
    },
    seller.token,
  );
  await enterApp(page, buyer.token);
  await page.goto('/');
  await searchAndOpen(page, product.name);
  await page.getByRole('button', { name: 'Buy now' }).click();
  await expect(page).toHaveURL(/\/app\/checkout/);
  const more = page.getByRole('button', { name: /show all/i });
  await expect(page.getByRole('list', { name: 'Your vouchers' })).toBeVisible();
  if (await more.isVisible()) await more.click();
  const voucher = page.getByRole('button', { name: new RegExp(code) });
  await voucher.click();
  await expect(voucher).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(/you save Rp\s1\.000/)).toBeVisible();
});
