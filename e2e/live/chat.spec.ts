import { expect, test } from '@playwright/test';

import {
  E2E_MODE,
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

test('older and new messages do not move the text you read', async ({
  page,
}) => {
  const sfx = makeSuffix();
  const seller = await makeUser(`s${sfx}`);
  const buyer = await makeUser(`b${sfx}`);
  const category = await makeCategory(seller.token, sfx);
  await makeProduct(seller.token, sfx, category.id);
  const me = (token: string) =>
    api<{ id: number }>('GET', '/api/users/_current', undefined, token);
  const sellerId = (await me(seller.token)).id;
  const say = (content: string) =>
    api(
      'POST',
      '/api/chats',
      { recipient_id: sellerId, content, client_message_id: content },
      buyer.token,
    );
  for (let i = 1; i <= 35; i++) await say(`message ${i}.`);

  await enterApp(page, seller.token);
  await page.getByRole('link', { name: 'Chat 35', exact: true }).click();
  await page.getByRole('link', { name: /message 35\./ }).click();
  const log = page.getByRole('log');
  await expect(log.getByText('message 35.')).toBeInViewport();
  await say('message 36.');
  await expect(log.getByText('message 36.')).toBeInViewport({
    timeout: 15_000,
  });

  await page.getByRole('button', { name: 'Older messages' }).click();
  await expect(log.getByText('message 1.')).toBeAttached();
  await expect(log.getByText('message 7.')).toBeInViewport();
  await expect(log.getByText('message 1.')).not.toBeInViewport();

  await say('message 37.');
  await expect(log.getByText('message 37.')).toBeAttached({ timeout: 15_000 });
  await expect(log.getByText('message 7.')).toBeInViewport();
  await expect(log.getByText('message 37.')).not.toBeInViewport();

  await page.getByLabel('Message', { exact: true }).fill('my answer');
  await page.keyboard.press('Enter');
  await expect(log.getByText('my answer')).toBeInViewport();
});

const sellerOf = async (productId: number) =>
  (await api<{ seller: { id: number } }>('GET', `/api/products/${productId}`))
    .seller;

test('a guest logs in and then asks about the product', async ({ page }) => {
  const sfx = makeSuffix();
  const seller = await makeUser(`s${sfx}`);
  const buyer = await makeUser(`b${sfx}`);
  const category = await makeCategory(seller.token, sfx);
  const product = await makeProduct(seller.token, sfx, category.id);

  await page.goto('/');
  await searchAndOpen(page, product.name);
  await page.getByRole('link', { name: 'Chat with seller' }).click();
  await page.getByLabel('Username').fill(buyer.username);
  await page.getByLabel('Password').fill(buyer.password);
  await page.getByRole('button', { name: /log in/i }).click();

  await expect(
    page.getByRole('button', { name: 'Remove product' }),
  ).toBeVisible();
  // The reason only the real backend runs this step is because the mock server remembers old cookies, so a session never ends there.
  if (E2E_MODE === 'live') {
    await page.context().clearCookies();
    await expect(page).toHaveURL(
      `/auth/login?redirectTo=${encodeURIComponent(`/app/chats/${(await sellerOf(product.id)).id}?product=${product.id}`)}`,
      { timeout: 15_000 },
    );
    await page.getByLabel('Username').fill(buyer.username);
    await page.getByLabel('Password').fill(buyer.password);
    await page.getByRole('button', { name: /log in/i }).click();
    await expect(
      page.getByRole('button', { name: 'Remove product' }),
    ).toBeVisible();
  }
  await page.getByLabel('Message', { exact: true }).fill('Which size?');
  await page.keyboard.press('Enter');
  const card = page.getByRole('log').getByRole('link', { name: product.name });
  await expect(card).toContainText('100.000');
  await expect(
    page.getByRole('button', { name: 'Remove product' }),
  ).toBeHidden();
  await card.click();
  await expect(page.getByRole('heading', { name: product.name })).toBeVisible();
});
