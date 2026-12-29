import { expect, test } from '@playwright/test';

import {
  api,
  enterApp,
  makeAddress,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
  payOrder,
  placeOrder,
} from './helpers';

test('the shop dashboard counts a paid order', async ({ page }) => {
  const sfx = makeSuffix();
  const seller = await makeUser(`s${sfx}`);
  const buyer = await makeUser(`b${sfx}`);
  const category = await makeCategory(seller.token, sfx);
  const product = await makeProduct(seller.token, sfx, category.id, {
    stock: 5,
  });
  const address = await makeAddress(buyer.token);
  await api(
    'POST',
    '/api/cart/items',
    { variant_id: product.variantId, quantity: 2 },
    buyer.token,
  );
  const order = await placeOrder(buyer.token, address.id);

  await enterApp(page, seller.token);
  const menu = page.getByRole('link', { name: 'Shop dashboard' }).first();
  await menu.click();
  await expect(page.getByText('No sales in this period.')).toBeVisible();

  await payOrder(buyer.token, order.id);
  await page.reload();
  const sales = page.locator('dl > div').filter({ hasText: /^Sales/ });
  await expect(sales).toContainText(/Rp\s*200\.000/);
  await expect(
    page.getByRole('link', { name: new RegExp(product.name) }),
  ).toContainText('2 sold');
  await page.getByRole('button', { name: '90 days' }).click();
  await expect(sales).toContainText('90 days before');
  await expect(sales).toContainText(/Rp\s*200\.000/);

  await page.getByRole('link', { name: /1\s*orders to ship/i }).click();
  await expect(page.getByRole('button', { name: 'Paid' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByText(`#${order.id}`)).toBeVisible();
});
