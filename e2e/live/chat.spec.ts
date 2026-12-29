import { expect, test } from '@playwright/test';

import {
  api,
  enterApp,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
  searchAndOpen,
} from './helpers';

test('a buyer and a seller chat with each other', async ({ browser }) => {
  const sfx = makeSuffix();
  const seller = await makeUser(`s${sfx}`);
  const buyer = await makeUser(`b${sfx}`);
  const category = await makeCategory(seller.token, sfx);
  const product = await makeProduct(seller.token, sfx, category.id);

  const buyerPage = await (await browser.newContext()).newPage();
  await enterApp(buyerPage, buyer.token);
  await buyerPage.goto('/');
  await searchAndOpen(buyerPage, product.name);
  await buyerPage.getByRole('link', { name: 'Chat with seller' }).click();
  await buyerPage.getByLabel('Message', { exact: true }).fill('Is it ready?');
  await buyerPage.getByRole('button', { name: 'Send' }).click();
  await expect(buyerPage.getByRole('log')).toContainText('Is it ready?');

  const sellerPage = await (await browser.newContext()).newPage();
  await enterApp(sellerPage, seller.token);
  await sellerPage.getByRole('link', { name: 'Chat 1', exact: true }).click();
  await sellerPage.getByRole('link', { name: /Is it ready\?/ }).click();
  await expect
    .poll(
      async () =>
        (
          await api<{ unread_count: number }>(
            'GET',
            '/api/chats/unread-count',
            undefined,
            seller.token,
          )
        ).unread_count,
    )
    .toBe(0);
  await sellerPage.getByLabel('Message', { exact: true }).fill('Yes, it is');
  await sellerPage.keyboard.press('Enter');

  await expect(buyerPage.getByRole('log')).toContainText('Yes, it is', {
    timeout: 15_000,
  });
  await expect(buyerPage.getByRole('log')).toContainText('Read');
});
