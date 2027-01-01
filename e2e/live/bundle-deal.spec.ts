import { expect, test } from '@playwright/test';

import {
  addToCart,
  enterApp,
  makeAddress,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
  searchAndOpen,
} from './helpers';

const localTime = (hours: number) => {
  const at = new Date(Date.now() + hours * 3_600_000);
  at.setMinutes(at.getMinutes() - at.getTimezoneOffset());
  return at.toISOString().slice(0, 16);
};

test('a seller makes a bundle deal and a buyer gets the discount', async ({
  browser,
}) => {
  const sfx = makeSuffix();
  const seller = await makeUser(`s${sfx}`);
  const buyer = await makeUser(`b${sfx}`);
  await makeAddress(buyer.token);
  const category = await makeCategory(seller.token, sfx);
  const product = await makeProduct(seller.token, sfx, category.id);
  const other = await makeProduct(seller.token, `${sfx}o`, category.id, {
    name: `Gadget ${sfx}`,
  });

  const shop = await (await browser.newContext()).newPage();
  shop.on('dialog', (dialog) => void dialog.accept());
  await enterApp(shop, seller.token);
  await shop.getByRole('link', { name: 'Bundle deals' }).first().click();
  await shop.getByLabel('Name', { exact: true }).fill('Two for less');
  await shop.getByLabel('Minimum quantity').fill('2');
  await shop.getByLabel('Discount in percent').fill('10');
  await shop.getByLabel('Starts at').fill(localTime(-1));
  await shop.getByLabel('Ends at').fill(localTime(24));
  await shop.getByRole('button', { name: 'Create' }).click();
  await expect(shop.getByText('Choose a product')).toBeVisible();
  await shop.getByLabel(product.name, { exact: true }).check();
  await shop.getByLabel(other.name).check();
  await shop.getByRole('button', { name: 'Create' }).click();
  const deal = shop
    .getByRole('list', { name: 'Bundle deals' })
    .getByRole('listitem');
  await expect(deal).toContainText('Two for less');
  await expect(deal).toContainText('Running');
  await expect(deal).toContainText(product.name);

  await deal.getByRole('button', { name: 'Edit' }).click();
  await expect(deal.getByText(/this deal runs now/i)).toBeVisible();
  await expect(deal.getByLabel(product.name, { exact: true })).toBeChecked();
  await deal.getByLabel('Name', { exact: true }).fill('Two, edited');
  await deal.getByLabel('Ends at').fill(localTime(48));
  await deal.getByRole('button', { name: 'Save deal' }).click();
  await expect(deal.getByText(/can only end earlier than/i)).toBeVisible();
  await deal.getByLabel('Ends at').fill(localTime(12));
  await deal.getByRole('button', { name: 'Save deal' }).click();
  await expect(shop.getByText('Bundle deal saved')).toBeVisible();
  await expect(deal).toContainText('Two, edited');
  await expect(deal).toContainText(other.name);

  const page = await (await browser.newContext()).newPage();
  await enterApp(page, buyer.token);
  await page.goto('/');
  await searchAndOpen(page, product.name);
  await expect(
    page.getByText('Buy 2 or more, get 10% off', { exact: true }),
  ).toBeVisible();
  await page.getByLabel('Qty').fill('5');
  await page
    .getByRole('region', { name: /more from this deal/i })
    .getByRole('link', { name: other.name })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(other.name);
  await expect(page.getByLabel('Qty')).toHaveValue('1');
  await addToCart(page);
  const saved = page.getByText(/^Bundle deal: -Rp\s20\.000/);
  await expect(page.getByText(/^Total: Rp\s100\.000/)).toBeVisible();
  await expect(saved).toBeHidden();
  await page.getByLabel('Quantity').fill('2');
  await page.getByLabel('Quantity').blur();
  await expect(saved).toBeVisible();
  await expect(page.getByText(/^Total: Rp\s180\.000/)).toBeVisible();

  await page.getByRole('link', { name: /checkout/i }).click();
  await expect(page.getByText(/^-Rp\s20\.000/)).toBeVisible();
  await page.getByRole('button', { name: /place order/i }).click();
  await expect(page).toHaveURL(/\/app\/orders\/\d+/, { timeout: 20_000 });
  await page
    .getByRole('link', { name: /orders/i })
    .first()
    .click();
  await page
    .getByRole('link', { name: /order #/i })
    .first()
    .click();
  await expect(page.getByText(/^-Rp\s20\.000/)).toBeVisible();

  await deal.getByRole('button', { name: 'Delete' }).click();
  await expect(shop.getByText('No bundle deals yet')).toBeVisible();
});
