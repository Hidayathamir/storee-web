import { expect, test } from '@playwright/test';

import {
  E2E_MODE,
  adminToken,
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

  // The reason only the real backend must be fast is because the mock server has no open connection, so there the page asks every few seconds.
  await expect(buyerPage.getByRole('log')).toContainText('Yes, it is', {
    timeout: E2E_MODE === 'live' ? 2_000 : 15_000,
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
    // The reason the wait is long is because the server checks an open connection every 30 seconds, and only then does the page notice the ended login.
    await api('POST', '/api/users/_logout', {}, buyer.token);
    await expect(page).toHaveURL(
      `/auth/login?redirectTo=${encodeURIComponent(`/app/chats/${(await sellerOf(product.id)).id}?product=${product.id}`)}`,
      { timeout: 45_000 },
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

test('a buyer sends a photo without its hidden data', async ({ browser }) => {
  const sfx = makeSuffix();
  const seller = await makeUser(`s${sfx}`);
  const buyer = await makeUser(`b${sfx}`);
  const category = await makeCategory(seller.token, sfx);
  const product = await makeProduct(seller.token, sfx, category.id);

  const buyerPage = await (await browser.newContext()).newPage();
  await enterApp(buyerPage, buyer.token);
  // The reason the page draws the photo is because the test needs a large file that a browser can read.
  const base64 = await buyerPage.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 3200;
    canvas.height = 1600;
    const context = canvas.getContext('2d')!;
    context.fillStyle = 'orange';
    context.fillRect(0, 0, 3200, 1600);
    return canvas.toDataURL('image/jpeg').split(',')[1];
  });
  const jpeg = Buffer.from(base64, 'base64');
  const secret = Buffer.from('GPS-SECRET');
  const comment = Buffer.concat([
    Buffer.from([0xff, 0xfe, 0, secret.length + 2]),
    secret,
  ]);
  const file = Buffer.concat([jpeg.subarray(0, 2), comment, jpeg.subarray(2)]);

  await buyerPage.goto('/');
  await searchAndOpen(buyerPage, product.name);
  await buyerPage.getByRole('link', { name: 'Chat with seller' }).click();
  await buyerPage
    .getByLabel('Photo file')
    .setInputFiles({ name: 'p.jpg', mimeType: 'image/jpeg', buffer: file });
  await buyerPage.getByRole('button', { name: 'Send photo' }).click();
  await expect(
    buyerPage.getByRole('img', { name: 'Sent by you' }),
  ).toBeVisible();

  const sellerPage = await (await browser.newContext()).newPage();
  await enterApp(sellerPage, seller.token);
  await sellerPage.getByRole('link', { name: 'Chat 1', exact: true }).click();
  await sellerPage.getByRole('link', { name: /Photo/ }).click();
  const image = sellerPage.getByRole('img', { name: /Sent by/ });
  await expect
    .poll(() =>
      image.evaluate((img: HTMLImageElement) => [
        img.naturalWidth,
        img.naturalHeight,
      ]),
    )
    .toEqual([1600, 800]);

  const url = (await image.getAttribute('src'))!;
  const sent = await sellerPage.request.get(url);
  expect(sent.headers()['content-type']).toBe('image/jpeg');
  expect((await sent.body()).includes(secret)).toBe(false);
  // The reason only the real backend runs this step is because the mock server remembers old cookies.
  if (E2E_MODE === 'live') {
    const guest = await (await browser.newContext()).request.get(url);
    expect(guest.status()).toBe(401);
  }
});

test('a buyer reports and blocks a shop, and an admin reads the report', async ({
  browser,
}) => {
  const sfx = makeSuffix();
  const seller = await makeUser(`s${sfx}`);
  const buyer = await makeUser(`b${sfx}`);
  const category = await makeCategory(seller.token, sfx);
  const product = await makeProduct(seller.token, sfx, category.id);
  const shopId = (await sellerOf(product.id)).id;
  const write = (token: string, to: number, content: string) =>
    api<{ sender_id: number }>(
      'POST',
      '/api/chats',
      { recipient_id: to, content, client_message_id: content },
      token,
    );
  const { sender_id: buyerId } = await write(buyer.token, shopId, 'Hello shop');
  await write(seller.token, buyerId, 'Pay me outside the store');

  const page = await (await browser.newContext()).newPage();
  page.on('dialog', (dialog) => dialog.accept());
  await enterApp(page, buyer.token);
  await page.getByRole('link', { name: 'Chat 1', exact: true }).click();
  await page.getByRole('link', { name: /pay me outside/i }).click();
  await page.getByRole('button', { name: 'Report' }).click();
  await page.getByLabel('Reason').selectOption('fraud');
  await page.getByLabel(/what happened/i).fill(`Note ${sfx}`);
  await page.getByRole('button', { name: 'Send report' }).click();
  await expect(page.getByText('Report sent')).toBeVisible();
  await page.getByRole('button', { name: 'Block', exact: true }).click();
  await expect(page.getByText(/you blocked/i)).toBeVisible();
  await expect(page.getByRole('log')).toContainText('Pay me outside');
  await expect(write(seller.token, buyerId, 'Answer me')).rejects.toThrow();

  const adminPage = await (await browser.newContext()).newPage();
  await enterApp(adminPage, await adminToken());
  await adminPage.getByRole('link', { name: 'Chat reports' }).first().click();
  await adminPage
    .getByRole('listitem')
    .filter({ hasText: `Note ${sfx}` })
    .getByRole('link')
    .click();
  const messages = adminPage.getByRole('region', { name: 'Reported messages' });
  await expect(messages).toContainText('Hello shop');
  await expect(messages).toContainText('Pay me outside the store');
  await adminPage.getByRole('button', { name: 'Mark as resolved' }).click();
  await expect(adminPage.getByText(/resolved on/i)).toBeVisible();

  await page.getByRole('button', { name: 'Unblock' }).click();
  await expect(page.getByLabel('Message', { exact: true })).toBeVisible();
  await write(seller.token, buyerId, 'Sorry');
  await expect(page.getByRole('log')).toContainText('Sorry', {
    timeout: 15_000,
  });
});
