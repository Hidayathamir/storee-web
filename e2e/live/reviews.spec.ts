import { expect, test, type Page } from '@playwright/test';

import {
  API,
  E2E_MODE,
  api,
  enterApp,
  searchAndOpen,
  makeAddress,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
  type SeededUser,
  placeOrder,
} from './helpers';

// The reason this spec seeds via the real API is because it drives the real review UI against the live backend (npm run test:e2e:live).
const suffix = makeSuffix();
let seller: SeededUser;
let productId = 0;
let productName = '';
let variantId = 0;
test.beforeAll(async () => {
  seller = await makeUser(suffix);
  const category = await makeCategory(seller.token, suffix);
  const product = await makeProduct(seller.token, suffix, category.id, {
    stock: 50,
  });
  productId = product.id;
  productName = product.name;
  variantId = product.variantId;
});

// The reason this seeds purchase stages via API is because review eligibility requires a completed order, which the UI flow is too slow to reach per test.
async function seedOrder(stage: 'pending' | 'completed'): Promise<SeededUser> {
  const buyer = await makeUser(makeSuffix());
  const address = await makeAddress(buyer.token);
  await api(
    'POST',
    '/api/cart/items',
    { variant_id: variantId, quantity: 1 },
    buyer.token,
  );
  const order = await placeOrder(buyer.token, address.id);
  if (stage === 'completed') {
    const payment = await api<{ id: number; token: string }>(
      'POST',
      `/api/orders/${order.id}/pay`,
      { method: 'mock_card' },
      buyer.token,
    );
    await api(
      'POST',
      `/api/payments/${payment.id}/confirm?token=${encodeURIComponent(payment.token)}`,
      {},
      buyer.token,
    );
    await api(
      'POST',
      `/api/orders/${order.id}/shipments`,
      { courier: 'JNE', tracking_number: `TRK-${order.id}` },
      seller.token,
    );
    await api('POST', `/api/orders/${order.id}/complete`, {}, buyer.token);
  }
  return buyer;
}

async function openProduct(page: Page, token: string): Promise<void> {
  await enterApp(page, token);
  await page
    .getByRole('link', { name: /^store$/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/products/, { timeout: 15_000 });
  await searchAndOpen(page, productName);
  await expect(page.getByRole('heading', { name: /^reviews$/i })).toBeVisible({
    timeout: 15_000,
  });
}

test('a buyer sends a review with a photo, and the seller replies', async ({
  page,
  browser,
}) => {
  const buyer = await seedOrder('completed');
  const text = `Great item ${makeSuffix()}`;
  await openProduct(page, buyer.token);
  await page.getByRole('button', { name: /^4 stars$/i }).click();
  await page.getByLabel(/review \(optional\)/i).fill(text);
  // The reason the page draws the photo is because the test needs a file that a browser can read.
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    const context = canvas.getContext('2d')!;
    context.fillStyle = 'orange';
    context.fillRect(0, 0, 640, 480);
    return canvas.toDataURL('image/jpeg').split(',')[1];
  });
  const photo = (name: string) => ({
    name,
    mimeType: 'image/jpeg',
    buffer: Buffer.from(base64, 'base64'),
  });
  await page
    .getByLabel('Review photo files')
    .setInputFiles([photo('a.jpg'), photo('b.jpg')]);
  await expect(page.getByText(/photos \(2 of 5\)/i)).toBeVisible();
  await page.getByRole('button', { name: /add review/i }).click();
  const review = page.getByRole('listitem').filter({ hasText: text });
  await expect(review.getByText('4/5')).toBeVisible();
  const photos = review.locator('img[loading="lazy"]');
  await expect(photos).toHaveCount(2);
  const width = () =>
    photos.first().evaluate((img: HTMLImageElement) => img.naturalWidth);
  await expect.poll(width).toBe(640);

  await review.getByRole('button', { name: 'Edit' }).click();
  await page.getByRole('button', { name: 'Remove photo 1' }).click();
  await page.getByRole('button', { name: /^5 stars$/i }).click();
  await page.getByRole('button', { name: 'Save review' }).click();
  await expect(review.getByText('5/5')).toBeVisible();
  await expect(photos).toHaveCount(1);

  const sellerPage = await (await browser.newContext()).newPage();
  await enterApp(sellerPage, seller.token);
  await sellerPage
    .getByRole('link', { name: /notifications/i })
    .first()
    .click();
  const received = sellerPage.getByText(
    `A buyer gave ${productName} 4 of 5 stars.`,
  );
  await expect(received).toHaveCount(1);
  await received.click();
  await expect(sellerPage).toHaveURL('/app/seller/reviews');
  const waiting = sellerPage.getByRole('listitem').filter({ hasText: text });
  await expect(waiting).toContainText(productName);
  await waiting.getByRole('button', { name: 'Reply' }).click();
  await sellerPage.getByLabel(/your reply/i).fill('Thank you!');
  await enterApp(page, buyer.token);
  await page
    .getByRole('link', { name: /notifications/i })
    .first()
    .click();
  const news = page.getByText(
    `The seller of ${productName} answered your review.`,
  );
  await expect(page.getByText(/unread$/)).toBeVisible();
  await expect(news).toHaveCount(0);
  await sellerPage.getByRole('button', { name: 'Send reply' }).click();
  await expect(waiting).toHaveCount(0);

  // The reason the mock waits longer is because it has no WebSocket, so the page asks every 30 seconds.
  await expect(news).toBeVisible({
    timeout: E2E_MODE === 'live' ? 5_000 : 45_000,
  });
  await page.getByRole('link', { name: 'View reply' }).click();
  await expect(review).toContainText('Reply from the seller');
  await expect(review).toContainText('Thank you!');

  // The reason a guest looks here is because the own review is always on top for the buyer.
  const guest = await (await browser.newContext()).newPage();
  await guest.goto('/');
  await searchAndOpen(guest, productName);
  await guest.getByRole('button', { name: /^With photos \(/ }).click();
  const seen = guest.getByRole('listitem').filter({ hasText: text });
  await expect(seen).toBeVisible();
  await guest.getByRole('button', { name: /^5 stars \(/ }).click();
  await expect(seen).toBeVisible();
  await expect(guest.getByRole('button', { name: /^1 star \(/ })).toHaveCount(
    0,
  );
});

test('review before delivery blocked', async ({ page }) => {
  const buyer = await seedOrder('pending');
  const attempt = await fetch(`${API}/api/products/${productId}/reviews`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${buyer.token}`,
    },
    body: JSON.stringify({ rating: 5, review_text: 'too soon' }),
  });
  expect(attempt.status).toBe(403);
  await openProduct(page, buyer.token);
  await expect(
    page.getByText(/you can write a review after you receive/i),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: /add review/i })).toHaveCount(
    0,
  );
});

test('a review needs stars, but no text', async ({ page }) => {
  const buyer = await seedOrder('completed');
  await openProduct(page, buyer.token);
  await page.getByRole('button', { name: /add review/i }).click();
  await expect(page.getByText(/select a rating from 1 to 5/i)).toBeVisible();
  await page.getByRole('button', { name: /^3 stars$/i }).click();
  await page.getByRole('button', { name: /add review/i }).click();
  await expect(page.getByRole('button', { name: 'Edit' })).toBeVisible();
  await expect(page.getByRole('button', { name: /add review/i })).toHaveCount(
    0,
  );
});

test('delete own review', async ({ page }) => {
  const buyer = await seedOrder('completed');
  const text = `Editable ${makeSuffix()}`;
  const created = await api<{ id: number }>(
    'POST',
    `/api/products/${productId}/reviews`,
    { rating: 5, review_text: text },
    buyer.token,
  );
  page.on('dialog', (dialog) => dialog.accept());
  await openProduct(page, buyer.token);
  await expect(page.getByText(text)).toBeVisible({ timeout: 15_000 });
  const reviewCard = page.locator('li', { hasText: text }).first();
  await expect(
    reviewCard.getByRole('button', { name: /^edit$/i }),
  ).toBeVisible();
  await expect(
    reviewCard.getByRole('button', { name: /^delete$/i }),
  ).toBeVisible();
  await reviewCard.getByRole('button', { name: /^delete$/i }).click();
  await expect(page.getByText(text)).toHaveCount(0, { timeout: 15_000 });
  expect(created.id).toBeGreaterThan(0);
});

test('cannot edit others review; duplicate blocked', async ({ page }) => {
  const owner = await seedOrder('completed');
  const text = `Owner review ${makeSuffix()}`;
  const created = await api<{ id: number }>(
    'POST',
    `/api/products/${productId}/reviews`,
    { rating: 5, review_text: text },
    owner.token,
  );
  const stranger = await makeUser(makeSuffix());
  await openProduct(page, stranger.token);
  await expect(page.getByText(text)).toBeVisible({ timeout: 15_000 });
  const card = page.locator('li', { hasText: text }).first();
  await expect(card.getByRole('button', { name: /^edit$/i })).toHaveCount(0);
  await expect(card.getByRole('button', { name: /^delete$/i })).toHaveCount(0);
  const duplicate = await fetch(`${API}/api/products/${productId}/reviews`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${owner.token}`,
    },
    body: JSON.stringify({ rating: 4, review_text: 'second' }),
  });
  expect(duplicate.status).toBe(409);
  expect(created.id).toBeGreaterThan(0);
});

test('a completed order counts as sold', async ({ page }) => {
  await seedOrder('completed');
  await page.goto('/');
  await searchAndOpen(page, productName);
  await expect(page.getByText(/· [1-9]\d* sold/).first()).toBeVisible();
  await page.goto('/');
  await page.getByLabel(/sort/i).selectOption('best_selling');
  await expect(page).toHaveURL(/sort=best_selling/);
  await expect(page.getByText(/· [1-9][\d.K]* sold/).first()).toBeVisible();
});
