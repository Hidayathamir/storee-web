import { expect, test } from '@playwright/test';

/**
 * Live-backend buyer + seller flow. Seeds data through the real API, then
 * drives the real UI. Run with: npm run test:e2e:live
 * Requires backend on VITE_APP_API_URL (default http://localhost:23001).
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

test('buyer buys a product and seller sees variant manager', async ({
  page,
}) => {
  // Seed: seller user -> category -> product -> variant (all via API).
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
  const token = login.token;

  const category = await api<{ id: number }>(
    'POST',
    '/api/categories',
    {
      name: `Cat${suffix}`,
      slug: `cat-${suffix}`,
    },
    token,
  );
  const product = await api<{ id: number }>(
    'POST',
    '/api/products',
    {
      name: `Widget ${suffix}`,
      slug: `widget-${suffix}`,
      category_id: category.id,
      description: 'e2e seed',
      status: 'active',
      images: [],
    },
    token,
  );
  await api(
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

  // Login through the UI.
  await page.goto('/auth/login');
  await page.getByLabel(/username/i).fill(username);
  await page.getByLabel(/^password/i).fill(password);
  await page.getByRole('button', { name: /log in/i }).click();
  // Login lands on /app (dashboard) via AuthLayout, or /products via the form.
  await expect(page).toHaveURL(/\/(app|products)/, { timeout: 15_000 });
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('storee_token')))
    .not.toBeNull();

  // Open the seeded product and add one to the cart.
  await page.goto('/');
  await page
    .getByRole('link', { name: new RegExp(`Widget ${suffix}`) })
    .first()
    .click();
  await expect(
    page.getByRole('button', { name: /add to cart/i }),
  ).toBeVisible();
  await page.getByRole('button', { name: /add to cart/i }).click();
  await expect(page).toHaveURL(/\/app\/cart/);

  // Checkout: add address, place order (mock pay inside the app).
  await page.goto('/app/checkout');
  await expect(page.getByRole('heading', { name: /checkout/i })).toBeVisible();
  const addAddress = page.getByRole('button', { name: /^add address$/i });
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
  await page.getByRole('button', { name: /place order/i }).click();
  await expect(page).toHaveURL(/\/app\/orders\/\d+$/);
  await expect(page.getByText(/paid/i).first()).toBeVisible();

  // Seller tools: edit the seeded product, then check variant manager.
  await page.goto('/app/seller/products');
  await expect(
    page.getByText(new RegExp(`Widget ${suffix}`)).first(),
  ).toBeVisible();
  await page
    .getByRole('button', { name: /edit product/i })
    .first()
    .click();
  const nameInput = page.getByLabel(/product name/i);
  await expect(nameInput).toBeVisible();
  await nameInput.fill(`Widget ${suffix} edited`);
  await page.getByRole('button', { name: /save product/i }).click();
  await expect(page.getByText(`Widget ${suffix} edited`)).toBeVisible();

  await expect(
    page.getByRole('button', { name: /add variant/i }).first(),
  ).toBeVisible();
});
