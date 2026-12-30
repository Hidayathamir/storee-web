import { expect, test, type Page } from '@playwright/test';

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

test.use({ viewport: { width: 390, height: 844 } });

const openTool = async (page: Page, name: string, openLabel: string) => {
  await page.getByRole('button', { name: 'Toggle Menu' }).click();
  await page.getByRole('link', { name }).first().click();
  await page.getByRole('button', { name: openLabel }).click();
};

const create = (page: Page) =>
  page.getByRole('button', { name: 'Create', exact: true }).click();

test('a seller makes a flash sale and a voucher, and a buyer uses both', async ({
  page,
  browser,
}) => {
  const suffix = makeSuffix();
  const seller = await makeUser(`s${suffix}`);
  const category = await makeCategory(seller.token, suffix);
  const product = await makeProduct(seller.token, suffix, category.id, {
    price: 100000,
    stock: 10,
  });
  await waitSearchable(product.name);
  await enterApp(page, seller.token);

  await openTool(page, 'Flash sales', 'New flash sale');
  await page.getByLabel('Name').fill('Payday');
  await expect(
    page.getByRole('option', { name: product.name }).first(),
  ).toBeAttached();
  await page.getByLabel('Flash price').fill('200000');
  await page.getByLabel('Flash stock').fill('2');
  await create(page);
  await expect(
    page.getByRole('alert').filter({ hasText: 'Choose a product' }),
  ).toBeVisible();
  await page.locator('select').first().selectOption(String(product.variantId));
  await create(page);
  await expect(page.getByText(/use less than the normal price/i)).toBeVisible();
  await page.getByLabel('Flash price').fill('60000');
  await create(page);
  await expect(page.getByText('Flash sale created')).toBeVisible();
  await expect(page.getByText('0 of 2 sold')).toBeVisible();

  const code = `HALF${suffix}`.toUpperCase();
  await openTool(page, 'Vouchers', 'New voucher');
  await page.getByLabel('Code').fill(code.toLowerCase());
  await page.getByLabel('Discount type').selectOption('percent');
  await page.getByLabel('Discount value').fill('50');
  await page.getByLabel('Maximum discount').fill('7000');
  await create(page);
  await expect(page.getByText('Voucher created')).toBeVisible();
  await expect(page.getByText(code)).toBeVisible();

  const buyer = await makeUser(`b${suffix}`);
  await makeAddress(buyer.token);
  const shopper = await (
    await browser.newContext({ viewport: { width: 390, height: 844 } })
  ).newPage();
  await enterApp(shopper, buyer.token);
  await shopper.goto('/');
  await searchAndOpen(shopper, product.name);
  await expect(shopper.getByText('· 2 left')).toBeVisible();
  await expect(shopper.getByText(/50% off, up to/)).toBeVisible();
  // The reason this measures the text is because a wide voucher row once pushed the page out of the phone screen.
  const box = await shopper
    .getByText('You can use one at checkout.')
    .boundingBox();
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  await shopper.getByRole('button', { name: /one more/i }).click();
  await shopper.getByRole('button', { name: /one more/i }).click();
  await expect(shopper.getByText(/^2 for .* each, 1 for the/)).toBeVisible();
  await shopper.getByRole('button', { name: /buy now/i }).click();
  // The reason this opens the whole list is because only the best three show, and other tests make vouchers too.
  await expect(
    shopper.getByRole('list', { name: 'Your vouchers' }),
  ).toBeVisible();
  const showAll = shopper.getByRole('button', { name: /show all/i });
  if (await showAll.isVisible()) await showAll.click();
  await shopper
    .getByRole('button', { name: new RegExp(`50% off.*${code}`) })
    .click();
  await expect(shopper.getByText(/-Rp\s7\.000/)).toBeVisible();
  const order = shopper.getByRole('button', { name: /place order/i });
  await expect(order).toBeEnabled({ timeout: 15_000 });
  await order.click();
  await expect(shopper.getByText(/status:\s*paid/i)).toBeVisible({
    timeout: 20_000,
  });
  const orders = await api<{ items: { discount_amount: number }[] }>(
    'GET',
    '/api/orders',
    undefined,
    buyer.token,
  );
  expect(orders.items[0].discount_amount).toBe(7000);
});
