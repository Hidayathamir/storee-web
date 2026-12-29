import { expect, test } from '@playwright/test';

import {
  E2E_MODE,
  adminToken,
  enterApp,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
  searchAndOpen,
} from './helpers';

test('an admin bans a seller and removes the ban', async ({ browser }) => {
  const sfx = makeSuffix();
  const seller = await makeUser(`s${sfx}`);
  const category = await makeCategory(seller.token, sfx);
  const product = await makeProduct(seller.token, sfx, category.id);

  const sellerPage = await (await browser.newContext()).newPage();
  await enterApp(sellerPage, seller.token);
  const page = await (await browser.newContext()).newPage();
  page.on('dialog', (dialog) => dialog.accept());
  await enterApp(page, await adminToken());
  await page.goto('/');
  await searchAndOpen(page, product.name);
  await page.getByRole('button', { name: 'Ban seller' }).click();
  await page.getByLabel(/reason/i).fill('Sells fakes');
  await page.getByRole('button', { name: 'Ban user' }).click();
  await expect(page.getByText('The seller is banned.')).toBeVisible();

  const guest = await (await browser.newContext()).newPage();
  const search = async () => {
    await guest.goto('/');
    await guest.getByPlaceholder(/search products/i).fill(product.name);
    await guest.getByRole('button', { name: /^search$/i }).click();
    await guest.waitForLoadState('networkidle');
    return guest.getByRole('link', { name: product.name }).count();
  };
  await expect.poll(search, { timeout: 30_000 }).toBe(0);
  const logIn = async () => {
    await guest.goto('/');
    await guest
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: /^log in$/i })
      .click();
    await guest.getByLabel('Username').fill(seller.username);
    await guest.getByLabel('Password').fill(seller.password);
    await guest.getByRole('button', { name: /log in/i }).click();
  };
  await logIn();
  await expect(
    guest.getByText('Your account is banned: Sells fakes'),
  ).toBeVisible();
  // The reason only the real backend runs this step is because the mock server remembers old cookies, so a session never ends there.
  if (E2E_MODE === 'live')
    await expect(sellerPage).toHaveURL(/\/auth\/login/, { timeout: 30_000 });

  await enterApp(page, await adminToken());
  await page.getByRole('link', { name: 'Banned users' }).first().click();
  const row = page
    .getByRole('listitem')
    .filter({ hasText: `@${seller.username}` });
  await expect(row).toContainText('Sells fakes');
  await row.getByRole('button', { name: 'Remove ban' }).click();
  await expect(row).toBeHidden();

  await expect.poll(search, { timeout: 30_000 }).toBeGreaterThan(0);
  await logIn();
  await expect(guest).not.toHaveURL(/\/auth\/login/);
});
