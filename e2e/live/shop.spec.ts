import { expect, test } from '@playwright/test';

import {
  enterApp,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
  searchAndOpen,
  waitSearchable,
} from './helpers';

test('a buyer opens a shop from a product and follows it', async ({ page }) => {
  const sfx = makeSuffix();
  const seller = await makeUser(`s${sfx}`);
  const buyer = await makeUser(`b${sfx}`);
  const category = await makeCategory(seller.token, sfx);
  const product = await makeProduct(seller.token, sfx, category.id);
  await waitSearchable(product.name);

  await enterApp(page, buyer.token);
  await page.goto('/');
  await searchAndOpen(page, product.name);
  await page.getByRole('link', { name: 'E2E Tester', exact: true }).click();
  await expect(page).toHaveURL(/\/shops\/\d+/);
  await expect(page.getByText(`@${seller.username}`)).toBeVisible();
  const followers = page.getByText('Followers').locator('xpath=..');
  await expect(followers).toContainText('0');
  await page.getByRole('button', { name: 'Follow', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Unfollow' })).toBeVisible();
  await expect(followers).toContainText('1');

  await page.getByLabel('Search in this shop').fill('no such product');
  await page.getByRole('button', { name: 'Search shop' }).click();
  await expect(page.getByText(/no results/i)).toBeVisible();
  await page.getByLabel('Search in this shop').fill(product.name);
  await page.getByRole('button', { name: 'Search shop' }).click();
  await page.getByRole('link', { name: product.name }).click();
  await expect(page).toHaveURL(/\/products\/\d+/);
});
