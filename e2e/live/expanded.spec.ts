import { expect, test } from '@playwright/test';

/**
 * Live-backend expanded flows. Seeds data through the real API, then drives
 * the real UI. Run with: npm run test:e2e:live
 * Requires backend on VITE_APP_API_URL (default http://localhost:23001).
 * Workers=1 in playwright.live.config.ts; tests share the seeded user below.
 */
const API = process.env.VITE_APP_API_URL ?? 'http://localhost:23001';
const suffix = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
const username = `e2e${suffix}`;
const password = 'Password123456!';

type Envelope<T> = { data: T };
async function api<T>(
  method: string,
  path: string,
  body?: unknown,
  token?: string,
  attempt = 0,
): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await res.json()) as Envelope<T> & { error_message?: string };
  if (res.status === 429 && attempt < 7) {
    await new Promise((r) => setTimeout(r, 2500 * (attempt + 1)));
    return api<T>(method, path, body, token, attempt + 1);
  }
  if (!res.ok)
    throw new Error(
      `${method} ${path} -> ${res.status}: ${json.error_message ?? ''}`,
    );
  return json.data;
}

let token = '';
let productId = 0;
let productName = '';
let variantId = 0;
let orderId = 0;
let voucherCode = '';

test.beforeAll(async () => {
  await api('POST', '/api/users', {
    username,
    name: 'E2E Tester',
    email: `${username}@example.com`,
    password,
  });
  const login = await api<{ token: string }>('POST', '/api/users/_login', {
    username,
    password,
  });
  token = login.token;

  const category = await api<{ id: number }>(
    'POST',
    '/api/categories',
    { name: `Cat${suffix}`, slug: `cat-${suffix}` },
    token,
  );
  productName = `Widget ${suffix}`;
  const product = await api<{ id: number }>(
    'POST',
    '/api/products',
    {
      name: productName,
      slug: `widget-${suffix}`,
      category_id: category.id,
      description: 'e2e seed',
      status: 'active',
      images: [],
    },
    token,
  );
  productId = product.id;
  const variant = await api<{ id: number }>(
    'POST',
    `/api/products/${product.id}/variants`,
    {
      sku: `SKU-${suffix}`,
      price: 100000,
      stock: 5,
      options: [{ name: 'Size', value: 'M' }],
    },
    token,
  );
  variantId = variant.id;

  const voucher = await api<{ code: string }>(
    'POST',
    '/api/vouchers',
    {
      code: `SAVE${suffix}`.slice(0, 20).toUpperCase(),
      discount_type: 'percent',
      discount_value: 10,
      min_spend: 0,
      usage_limit: 100,
      expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    },
    token,
  );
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
    token,
  );
});

async function loginUI(page: import('@playwright/test').Page) {
  await page.goto('/auth/login');
  await page.getByLabel(/username/i).fill(username);
  await page.getByLabel(/^password/i).fill(password);
  await page.getByRole('button', { name: /log in/i }).click();
  const ok = await page
    .waitForURL(/\/(app|products)/, { timeout: 8_000 })
    .then(() => true)
    .catch(() => false);
  if (!ok) {
    await page.waitForTimeout(3_000);
    await page.getByRole('button', { name: /log in/i }).click();
  }
  await expect(page).toHaveURL(/\/(app|products)/, { timeout: 15_000 });
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('storee_token')))
    .not.toBeNull();
}

test('register via UI creates account', async ({ page }) => {
  const name = `Reg ${suffix}`;
  const uname = `reg${suffix}`;
  await page.goto('/auth/register');
  await page.getByLabel(/full name/i).fill(name);
  await page.getByLabel(/^username$/i).fill(uname);
  await page.getByLabel(/email/i).fill(`${uname}@example.com`);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole('button', { name: /^register$/i }).click();
  // Backend rate-limits register (429); retry submit once after a pause.
  const registered = await page
    .waitForFunction(
      () => !!localStorage.getItem('storee_token'),
      null,
      { timeout: 8_000 },
    )
    .then(() => true)
    .catch(() => false);
  if (!registered) {
    await page.waitForTimeout(3_000);
    await page.getByRole('button', { name: /^register$/i }).click();
  }
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('storee_token')), {
      timeout: 15_000,
    })
    .not.toBeNull();
});

test('search finds seeded product', async ({ page }) => {
  await page.goto('/');
  await page.getByPlaceholder(/search products/i).fill(productName);
  await page.getByRole('button', { name: /^search$/i }).click();
  await expect(
    page.getByRole('link', { name: new RegExp(productName) }).first(),
  ).toBeVisible();
});

test('wishlist toggle from product detail', async ({ page }) => {
  await loginUI(page);
  await page.goto(`/products/${productId}`);
  const addBtn = page.getByRole('button', { name: /add to wishlist/i });
  await expect(addBtn).toBeVisible();
  await addBtn.click();
  await expect(
    page.getByRole('button', { name: /remove from wishlist/i }),
  ).toBeVisible({ timeout: 15_000 });

  await page.goto('/app/wishlist');
  await expect(page.getByText(productName).first()).toBeVisible();
});

test('reviews summary visible on product detail', async ({ page }) => {
  await page.goto(`/products/${productId}`);
  await expect(page.getByText(/average rating:/i)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(/reviews/i).first()).toBeVisible();
});

test('buyer buys with voucher and seller ships order', async ({ page }) => {
  await loginUI(page);
  await page.goto(`/products/${productId}`);
  await expect(
    page.getByRole('button', { name: /add to cart/i }),
  ).toBeVisible();
  await page.getByRole('button', { name: /add to cart/i }).click();
  await expect(page).toHaveURL(/\/app\/cart/);

  await page.goto('/app/checkout');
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
    await page.waitForTimeout(800);
  }
  await page.getByRole('button', { name: /place order/i }).click();
  // Checkout may land on the detail page or the orders list.
  await expect(page).toHaveURL(/\/app\/orders(\/\d+)?$/);
  let match = page.url().match(/\/app\/orders\/(\d+)$/);
  if (!match) {
    const firstOrder = page.locator('a[href^="/app/orders/"]').first();
    await expect(firstOrder).toBeVisible({ timeout: 15_000 });
    const href = await firstOrder.getAttribute('href');
    match = href?.match(/\/(\d+)$/) ?? null;
    if (href) await page.goto(href);
  }
  orderId = match ? Number(match[1]) : 0;
  await expect(page.getByText(/paid/i).first()).toBeVisible();
  expect(orderId).toBeGreaterThan(0);

  // Ship as seller (same user owns the seeded product in this seed setup).
  await page.getByRole('button', { name: /ship order/i }).click();
  await page.getByLabel(/courier/i).fill('JNE');
  await page.getByLabel(/tracking number/i).fill(`TRK-${suffix}`);
  await page.getByRole('button', { name: /^ship$/i }).click();
  await expect(page.getByText(/shipped|waiting/i).first()).toBeVisible({
    timeout: 15_000,
  });
});

test('notifications page loads after order', async ({ page }) => {
  await loginUI(page);
  await page.goto('/app/notifications');
  await expect(page.getByText(/notifications/i).first()).toBeVisible({
    timeout: 15_000,
  });
});

test('seller flash sales and vouchers pages render', async ({ page }) => {
  await loginUI(page);
  await page.goto('/app/seller/flash-sales');
  await expect(page.getByText(/create flash sale/i)).toBeVisible({
    timeout: 15_000,
  });
  await page.goto('/app/seller/vouchers');
  await expect(page.getByText(/create voucher/i)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(voucherCode).first()).toBeVisible();
});

test('cancel a pending order via UI', async ({ page }) => {
  // Place-order auto-pays in this app, so seed a pending order via API:
  // create address + cart item, then POST /api/orders without paying.
  const addresses = await api<{ id: number }[]>(
    'GET',
    '/api/addresses',
    undefined,
    token,
  );
  let addressId = addresses[0]?.id;
  if (!addressId) {
    const created = await api<{ id: number }>(
      'POST',
      '/api/addresses',
      {
        label: 'home',
        recipient_name: 'E2E Tester',
        phone: '081234567890',
        province: 'DKI Jakarta',
        city: 'Jakarta',
        district: 'Gambir',
        postal_code: '10110',
        detail: 'Jl. Merdeka 3',
      },
      token,
    );
    addressId = created.id;
  }
  await api(
    'POST',
    '/api/cart/items',
    { variant_id: variantId, quantity: 1 },
    token,
  );
  const order = await api<{ id: number }>(
    'POST',
    '/api/orders',
    { address_id: addressId },
    token,
  );

  await page.goto('/auth/login');
  await page.evaluate((tok) => localStorage.setItem('storee_token', tok), token);
  await page.goto(`/app/orders/${order.id}`);
  await expect(
    page.getByRole('button', { name: /cancel order/i }),
  ).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: /cancel order/i }).click();
  await expect(page.getByText(/cancelled/i).first()).toBeVisible({
    timeout: 15_000,
  });
});
