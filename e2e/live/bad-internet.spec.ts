import { expect, test } from '@playwright/test';

import {
  api,
  enterApp,
  makeAddress,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
  searchAndOpen,
  waitSearchable,
} from './helpers';

const newProduct = async () => {
  const suffix = makeSuffix();
  const seller = await makeUser(`s${suffix}`);
  const category = await makeCategory(seller.token, suffix);
  const product = await makeProduct(seller.token, suffix, category.id, {
    price: 25000,
    stock: 5,
  });
  await waitSearchable(product.name);
  return { suffix, product };
};

test('a product that did not load opens when the internet is back', async ({
  page,
  context,
}) => {
  const { product } = await newProduct();
  await page.goto('/');
  await page.getByPlaceholder(/search products/i).fill(product.name);
  // The reason the test waits for the answer is because the home page can show the same card, and it goes away while the search runs.
  const answer = page.waitForResponse(
    (res) => res.url().includes('_search') && res.ok(),
  );
  await page.getByPlaceholder(/search products/i).press('Enter');
  await answer;
  const card = page.getByRole('link', { name: product.name }).first();
  await expect(card).toBeVisible();

  await context.setOffline(true);
  await expect(page.getByText('No internet connection')).toBeVisible();
  await card.click();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();

  await context.setOffline(false);
  await expect(page.getByText('No internet connection')).toBeHidden();
  await expect(page.getByRole('heading', { name: product.name })).toBeVisible();
});

test('an order without internet is not sent later by itself', async ({
  page,
  context,
}) => {
  const { suffix, product } = await newProduct();
  const buyer = await makeUser(`b${suffix}`);
  await makeAddress(buyer.token);
  await enterApp(page, buyer.token);
  await page.goto('/');
  await searchAndOpen(page, product.name);
  await page.getByRole('button', { name: /buy now/i }).click();
  const order = page.getByRole('button', { name: /place order/i });
  await expect(order).toBeEnabled({ timeout: 15_000 });

  await context.setOffline(true);
  await order.click();
  await expect(page.getByText(/we cannot reach storee/i)).toBeVisible();
  await expect(order).toBeEnabled();

  await context.setOffline(false);
  await expect(page.getByText('No internet connection')).toBeHidden();
  const orders = await api<{ items: unknown[] }>(
    'GET',
    '/api/orders',
    undefined,
    buyer.token,
  );
  expect(orders.items).toHaveLength(0);
  await expect(order).toBeEnabled();
  await order.click();
  await expect(page.getByText(/status:\s*paid/i)).toBeVisible({
    timeout: 20_000,
  });
});
