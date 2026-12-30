import { expect, test } from '@playwright/test';

import {
  adminToken,
  enterApp,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
  searchAndOpen,
} from './helpers';

test('an admin removes a reported product and puts it back', async ({
  browser,
}) => {
  const sfx = makeSuffix();
  const seller = await makeUser(`s${sfx}`);
  const buyer = await makeUser(`b${sfx}`);
  const category = await makeCategory(seller.token, sfx);
  const product = await makeProduct(seller.token, sfx, category.id);

  const page = await (await browser.newContext()).newPage();
  await enterApp(page, buyer.token);
  await page.goto('/');
  await searchAndOpen(page, product.name);
  await page.getByRole('button', { name: 'Report product' }).click();
  await page.getByLabel('Reason').selectOption('counterfeit');
  await page.getByLabel(/what happened/i).fill('This is a copy.');
  await page.getByRole('button', { name: 'Send report' }).click();
  await expect(page.getByText('Report sent')).toBeVisible();

  const admin = await (await browser.newContext()).newPage();
  await enterApp(admin, await adminToken());
  await admin.getByRole('link', { name: 'Product reports' }).first().click();
  const row = admin.getByRole('listitem').filter({ hasText: product.name });
  await expect(row).toContainText('This is a copy.');
  await row.getByRole('button', { name: 'Remove product' }).click();
  await admin.getByLabel(/reason/i).fill('Sells a copy');
  await admin.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(row).toBeHidden();

  await page.reload();
  await expect(page.getByText(/this product is not for sale/i)).toBeVisible();

  const shop = await (await browser.newContext()).newPage();
  await enterApp(shop, seller.token);
  await shop
    .getByRole('link', { name: /notifications/i })
    .first()
    .click();
  await expect(
    shop.getByText(`An admin removed ${product.name}. Reason: Sells a copy`),
  ).toBeVisible();
  await shop.getByRole('link', { name: 'View product' }).first().click();
  await expect(
    shop.getByText('An admin removed this product. Reason: Sells a copy'),
  ).toBeVisible();

  await admin.getByRole('button', { name: 'Resolved' }).click();
  await row.getByRole('button', { name: 'Put back for sale' }).click();
  await expect(row).toContainText('Buyers can still buy it.');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    product.name,
  );
});
