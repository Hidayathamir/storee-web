import { expect, test } from '@playwright/test';

import {
  api,
  enterApp,
  searchAndOpen,
  loginUI,
  makeAddress,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
  makeVoucher,
  PASSWORD,
  placeOrder,
} from './helpers';

// The reason this spec seeds via the real API is because it drives the real UI against the live backend (npm run test:e2e:live, VITE_APP_API_URL default http://localhost:23001; workers=1, tests share the seeded user).

const suffix = makeSuffix();
let token = '';
let sellerToken = '';
let productName = '';
let variantId = 0;
let orderId = 0;
let voucherCode = '';
let username = '';
let password = PASSWORD;

test.beforeAll(async () => {
  const user = await makeUser(suffix);
  username = user.username;
  token = user.token;

  sellerToken = (await makeUser(`shop${suffix}`)).token;
  const category = await makeCategory(sellerToken, suffix);
  const product = await makeProduct(sellerToken, suffix, category.id);
  productName = product.name;
  variantId = product.variantId;

  const voucher = await makeVoucher(sellerToken, suffix);
  voucherCode = voucher.code;

  const starts = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const ends = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  await api(
    'POST',
    '/api/flash-sales',
    {
      name: `Sale ${suffix}`,
      starts_at: starts,
      ends_at: ends,
      variants: [{ variant_id: variantId, flash_price: 90000, flash_stock: 3 }],
    },
    sellerToken,
  );
});

test('register via UI creates account', async ({ page }) => {
  const name = `Reg ${suffix}`;
  const uname = `reg${suffix}`;
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: /^log in$/i })
    .click();
  await page.getByRole('link', { name: /^register$/i }).click();
  await page.getByLabel(/full name/i).fill(name);
  await page.getByLabel(/^username$/i).fill(uname);
  await page.getByLabel(/email/i).fill(`${uname}@example.com`);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole('button', { name: /^register$/i }).click();
  // The reason this polls for the cookie and resubmits on timeout is because the backend rate-limits register with 429, so a fixed sleep wastes time on the happy path.
  const hasCookie = async () =>
    (await page.context().cookies()).some((c) => c.name === 'access_token');
  for (let attempt = 0; attempt < 4; attempt++) {
    let ok = false;
    try {
      await expect
        .poll(hasCookie, { timeout: 5_000, intervals: [250, 500, 1_000] })
        .toBe(true);
      ok = true;
    } catch {
      ok = false;
    }
    if (ok) break;
    await page.getByRole('button', { name: /^register$/i }).click();
  }
  await expect.poll(hasCookie, { timeout: 15_000 }).toBe(true);
});

test('buyer buys with voucher and seller ships order', async ({ page }) => {
  await loginUI(page, { username, password });
  await page
    .getByRole('link', { name: /^store$/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/products/, { timeout: 15_000 });
  await searchAndOpen(page, productName);
  await expect(
    page.getByRole('button', { name: /add to cart/i }),
  ).toBeVisible();
  await page.getByRole('button', { name: /add to cart/i }).click();
  await expect(page).toHaveURL(/\/app\/cart/);

  await page.getByRole('link', { name: /checkout/i }).click();
  await expect(page.getByRole('heading', { name: /checkout/i })).toBeVisible();
  const addAddress = page.getByRole('button', { name: /^add address$/i });
  if (await addAddress.isVisible().catch(() => false)) {
    await addAddress.click();
    await page.getByLabel(/recipient name/i).fill('E2E Tester');
    await page.getByLabel(/phone/i).fill('081234567890');
    await page.getByLabel(/label/i).fill('home');
    await page.getByLabel(/province/i).fill('DKI Jakarta');
    await page.getByLabel(/city/i).fill('Jakarta');
    await page.getByLabel(/district/i).fill('Gambir');
    await page.getByLabel(/postal code/i).fill('10110');
    await page.getByLabel(/full address/i).fill('Jl. Merdeka 1');
    await page.getByRole('button', { name: /save address/i }).click();
    await expect(page.getByText(/Jl\. Merdeka 1/)).toBeVisible();
  }

  const voucherInput = page.getByLabel(/voucher code/i);
  if (await voucherInput.count()) {
    await voucherInput.fill(voucherCode);
    await expect(page.getByText(/Discount/).first()).toBeVisible({
      timeout: 15_000,
    });
  }
  await page.getByRole('button', { name: /place order/i }).click();
  await expect(page).toHaveURL(/\/app\/orders(\/\d+)?$/);
  let match = page.url().match(/\/app\/orders\/(\d+)$/);
  if (!match) {
    const orders = await api<{ id: number }[] | { items?: { id: number }[] }>(
      'GET',
      '/api/orders',
      undefined,
      token,
    );
    const list = Array.isArray(orders) ? orders : (orders.items ?? []);
    const created = list.reduce((max, o) => Math.max(max, o.id), 0);
    expect(created).toBeGreaterThan(0);
    await page
      .getByRole('link', { name: /orders/i })
      .first()
      .click();
    await page
      .getByRole('link', { name: new RegExp(`Order #${created}\\b`) })
      .click();
    match = [null, String(created)] as unknown as RegExpMatchArray;
  }
  orderId = match ? Number(match[1]) : 0;
  await expect(page.getByText(/paid/i).first()).toBeVisible();
  expect(orderId).toBeGreaterThan(0);

  await enterApp(page, sellerToken);
  await page
    .getByRole('link', { name: /seller orders/i })
    .first()
    .click();
  await page
    .getByRole('link', { name: new RegExp(`Order #${orderId}\\b`) })
    .click();
  await page.getByRole('button', { name: /ship order/i }).click();
  await expect(page.getByText(/buyer chose/i)).toContainText('JNE REG');
  await page.getByLabel(/tracking number/i).fill(`TRK-${suffix}`);
  await page.getByRole('button', { name: /^ship$/i }).click();
  await expect(page.getByText(new RegExp(`TRK-${suffix}`)).first()).toBeVisible(
    {
      timeout: 15_000,
    },
  );
  await expect(page.getByText(/shipped/i).first()).toBeVisible({
    timeout: 15_000,
  });
});

test('notifications page loads after order', async ({ page }) => {
  await enterApp(page, token);
  await page
    .getByRole('link', { name: /notifications/i })
    .first()
    .click();
  await expect(page.getByText(/notifications/i).first()).toBeVisible({
    timeout: 15_000,
  });
});

test('cancel a pending order via UI', async ({ page }) => {
  // The reason this seeds a pending order via the API is because place-order auto-pays in this app, so the UI cannot produce a pending order to cancel.
  const addresses = await api<{ id: number }[]>(
    'GET',
    '/api/addresses',
    undefined,
    token,
  );
  let addressId = addresses[0]?.id;
  if (!addressId) {
    const created = await makeAddress(token, { detail: 'Jl. Merdeka 3' });
    addressId = created.id;
  }
  await api(
    'POST',
    '/api/cart/items',
    { variant_id: variantId, quantity: 1 },
    token,
  );
  const order = await placeOrder(token, addressId);

  await enterApp(page, token);
  await page
    .getByRole('link', { name: /orders/i })
    .first()
    .click();
  await page
    .getByRole('link', { name: new RegExp(`Order #${order.id}\\b`) })
    .click();
  await expect(page.getByRole('button', { name: /cancel order/i })).toBeVisible(
    { timeout: 15_000 },
  );
  await page.getByRole('button', { name: /cancel order/i }).click();
  await expect(page.getByText(/cancelled/i).first()).toBeVisible({
    timeout: 15_000,
  });
});
