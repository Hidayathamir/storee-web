import { expect, test } from '@playwright/test';

// The reason this spec seeds via the real API is because it drives the real UI against the live backend (npm run test:e2e:live, VITE_APP_API_URL default http://localhost:23001; workers=2, each file seeds its own user).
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
  const text = await res.text();
  let json: Envelope<T> & { error_message?: string } = {} as never;
  try {
    json = JSON.parse(text) as Envelope<T> & { error_message?: string };
  } catch {
    json = {} as never;
  }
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

// The reason this enters the app with the seeded cookie is because the _login rate-limit window lasts minutes, so UI login retries dominate test time, and Playwright addCookies can set the HttpOnly access_token that page JavaScript cannot.
async function enterApp(page: import('@playwright/test').Page) {
  await page.context().addCookies([
    {
      name: 'access_token',
      value: token,
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
    },
  ]);
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('storee-session', '1');
    } catch {}
  });
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: /^dashboard$/i })
    .click();
  await expect(page).toHaveURL(/\/app/, { timeout: 15_000 });
  await expect(
    page.getByRole('link', { name: /notifications/i }).first(),
  ).toBeVisible();
}

test('search finds seeded product', async ({ page }) => {
  await page.goto('/');
  await page.getByPlaceholder(/search products/i).fill(productName);
  await page.getByRole('button', { name: /^search$/i }).click();
  await expect(
    page.getByRole('link', { name: new RegExp(productName) }).first(),
  ).toBeVisible();
});

test('wishlist toggle from product detail', async ({ page }) => {
  await enterApp(page);
  await page
    .getByRole('link', { name: /^store$/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/products/, { timeout: 15_000 });
  await page
    .getByRole('link', { name: new RegExp(productName) })
    .first()
    .click();
  const addBtn = page.getByRole('button', { name: /add to wishlist/i });
  await expect(addBtn).toBeVisible();
  await addBtn.click();
  await expect(
    page.getByRole('button', { name: /remove from wishlist/i }),
  ).toBeVisible({ timeout: 15_000 });

  await page.getByRole('link', { name: /all products/i }).click();
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: /^dashboard$/i })
    .click();
  await page
    .getByRole('link', { name: /wishlist/i })
    .first()
    .click();
  await expect(page.getByText(productName).first()).toBeVisible();
});

test('reviews summary visible on product detail', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('link', { name: new RegExp(productName) })
    .first()
    .click();
  await expect(page.getByText(/average rating:/i)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(/reviews/i).first()).toBeVisible();
});

test('seller flash sales and vouchers pages render', async ({ page }) => {
  await enterApp(page);
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: /flash sales/i })
    .click();
  await expect(page.getByText(/create flash sale/i)).toBeVisible({
    timeout: 15_000,
  });
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: /vouchers/i })
    .click();
  await expect(page.getByText(/create voucher/i)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(voucherCode).first()).toBeVisible();
});
