import { expect, test, type Page } from '@playwright/test';

import {
  enterApp,
  makeAddress,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
  searchAndOpen,
} from './helpers';

const PHONE = { width: 390, height: 844 };

const expectFits = async (page: Page) => {
  const extra = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(extra).toBeLessThanOrEqual(0);
};

test('a guest finds the search on the product page', async ({ page }) => {
  const suffix = makeSuffix();
  const seller = await makeUser(suffix);
  const category = await makeCategory(seller.token, suffix);
  const product = await makeProduct(seller.token, suffix, category.id);
  await page.setViewportSize(PHONE);
  await page.goto('/');
  await searchAndOpen(page, product.name);
  await expect(page).toHaveURL(/\/products\/\d+/);
  await expect(page.getByRole('heading', { name: product.name })).toBeVisible();
  await expectFits(page);
  await page.getByPlaceholder(/search products/i).fill('no such product');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL(/\/products\?q=no\+such\+product/);
  await expect(page.getByRole('button', { name: /^filters/i })).toBeVisible();
  await expect(page.getByLabel(/min price/i)).toBeHidden();
  await page.getByRole('button', { name: /^filters/i }).click();
  await expect(page.getByLabel(/min price/i)).toBeVisible();
  await expectFits(page);
});

test('a seller has the cart and the product list on a phone', async ({
  page,
}) => {
  const suffix = makeSuffix();
  const seller = await makeUser(suffix);
  const category = await makeCategory(seller.token, suffix);
  const product = await makeProduct(seller.token, suffix, category.id);
  await enterApp(page, seller.token);
  await page.getByRole('link', { name: /seller products/i }).click();
  await expect(page.getByText(product.name).first()).toBeVisible();
  await page.setViewportSize(PHONE);
  await expectFits(page);
  await expect(page.getByRole('heading', { name: /create/i })).toBeHidden();
  await page.getByRole('button', { name: 'New product' }).click();
  await expect(page.getByRole('heading', { name: /create/i })).toBeVisible();
  await page.getByRole('link', { name: /^cart/i }).click();
  await expect(page).toHaveURL(/\/app\/cart/);
});

test('a buyer on a phone always sees the button to buy', async ({ page }) => {
  const suffix = makeSuffix();
  const seller = await makeUser(suffix);
  const buyer = await makeUser(`b${suffix}`);
  await makeAddress(buyer.token);
  const category = await makeCategory(seller.token, suffix);
  const product = await makeProduct(seller.token, suffix, category.id);
  await enterApp(page, buyer.token);
  await page.setViewportSize(PHONE);
  await page.goto('/');
  await searchAndOpen(page, product.name);
  const add = page.getByRole('button', { name: 'Add to cart' });
  await expect(add).toBeInViewport({ ratio: 1 });
  await page.locator('#reviews').scrollIntoViewIfNeeded();
  await expect(add).toBeInViewport({ ratio: 1 });
  await expectFits(page);
  await add.click();
  await expect(page).toHaveURL(/\/app\/cart/);
  const checkout = page.getByRole('link', { name: 'Checkout' });
  await expect(checkout).toBeInViewport({ ratio: 1 });
  await expectFits(page);
  await checkout.click();
  const place = page.getByRole('button', { name: /place order/i });
  await expect(place).toBeInViewport({ ratio: 1 });
  await expect(place).toBeEnabled();
  await expectFits(page);
  await place.click();
  await expect(page).toHaveURL(/\/app\/orders\/\d+/);
  const steps = page.getByRole('list', { name: 'Order steps' });
  await expect(steps.locator('[aria-current]')).toHaveText('Shipped');
  await expectFits(page);
});
