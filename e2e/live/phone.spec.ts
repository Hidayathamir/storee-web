import { expect, test, type Locator, type Page } from '@playwright/test';

import {
  addToCart,
  api,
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
  await addToCart(page);
  const checkout = page.getByRole('link', { name: /^checkout/i });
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
  await expect(steps.locator('[aria-current]')).toHaveText(/Paid/);
  await expectFits(page);
});

const expectClear = async (message: Locator, ...parts: Locator[]) => {
  await expect(message).toBeVisible();
  const a = (await message.boundingBox())!;
  for (const part of parts) {
    await expect(part).toBeVisible();
    const b = (await part.boundingBox())!;
    const isApart =
      a.y >= b.y + b.height ||
      b.y >= a.y + a.height ||
      a.x >= b.x + b.width ||
      b.x >= a.x + a.width;
    expect(isApart, `the message does not cover ${part}`).toBe(true);
  }
};

test('a message on a phone does not cover what it is about', async ({
  page,
}) => {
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

  await page.route('**/reports', (route) => route.fulfill({ status: 500 }));
  await page.getByRole('button', { name: /report product/i }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('combobox').selectOption({ index: 1 });
  const send = dialog.getByRole('button', { name: /send|report/i }).last();
  await send.click();
  const message = page.locator('[data-notifications] [role=alert]');
  await expectClear(message, send);
  await dialog.getByRole('button', { name: 'Close' }).click();
  await message.getByRole('button', { name: 'Close' }).click();

  const add = page.getByRole('button', { name: 'Add to cart' });
  await add.click();
  await expectClear(
    message,
    add,
    page.getByRole('button', { name: /buy now/i }),
  );
  await addToCart(page);
  await page.getByRole('link', { name: /^checkout/i }).click();
  const place = page.getByRole('button', { name: /place order/i });
  await expect(place).toBeEnabled();
  await api(
    'PUT',
    `/api/variants/${product.variantId}`,
    {
      sku: `SKU-${suffix}`,
      price: 100000,
      stock: 0,
      expected_stock: 5,
      options: [{ name: 'Size', value: 'M' }],
    },
    seller.token,
  );
  await place.click();
  await expect(page).toHaveURL(/\/app\/cart/);
  await expectClear(
    message,
    page.getByRole('heading', { name: 'Cart' }),
    page.getByText(product.name),
    page.locator('main section').first(),
    page.getByText('Sold out'),
    page.getByText(/^total:/i),
    page.getByText('Choose what you want to buy.'),
  );
});
