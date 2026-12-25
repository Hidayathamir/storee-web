import { expect, test } from '@playwright/test';

// The reason this spec seeds via the real API is because it drives the real UI against the live backend (npm run test:e2e:live, VITE_APP_API_URL default http://localhost:23001).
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

test('buyer buys a product and seller sees variant manager', async ({
  page,
}) => {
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

  // The reason this enters the app with the seeded cookie is because the _login rate-limit window lasts minutes, so UI login retries dominate test time, and Playwright addCookies can set the HttpOnly access_token that page JavaScript cannot.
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
    .getByRole('link', { name: new RegExp(`Widget ${suffix}`) })
    .first()
    .click();
  await expect(
    page.getByRole('button', { name: /add to cart/i }),
  ).toBeVisible();
  await page.getByRole('button', { name: /add to cart/i }).click();
  await expect(page).toHaveURL(/\/app\/cart/);

  await page.getByRole('link', { name: /checkout/i }).click();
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
  // The reason this re-clicks Place order until the URL leaves checkout is because the backend rate-limits order creation (429 toast), and checkout falls back to the orders list on failure.
  for (let attempt = 0; attempt < 4; attempt++) {
    await page.getByRole('button', { name: /place order/i }).click();
    const left = await page
      .waitForURL(/\/app\/orders(\/\d+)?$/, { timeout: 8_000 })
      .then(() => true)
      .catch(() => false);
    if (left) break;
  }
  await expect(page).toHaveURL(/\/app\/orders(\/\d+)?$/);
  // The reason this opens the order only when still on the list is because checkout auto-pays and lands on the detail page when payment succeeds, with status Paid.
  if (page.url().endsWith('/app/orders')) {
    await page.getByRole('link', { name: /pending payment/i }).click();
  }
  // The reason this re-clicks Pay now until Paid shows is because payment creation is rate-limited (429 toast), so the order stays pending_payment.
  for (let attempt = 0; attempt < 6; attempt++) {
    if (
      await page
        .getByText(/^paid$/i)
        .first()
        .isVisible()
        .catch(() => false)
    )
      break;
    await page.getByRole('button', { name: /pay now/i }).click();
    const paid = await page
      .getByText(/^paid$/i)
      .first()
      .waitFor({ state: 'visible', timeout: 8_000 })
      .then(() => true)
      .catch(() => false);
    if (paid) break;
    await page.waitForTimeout(2_500 * (attempt + 1));
  }
  await expect(page.getByText(/^paid$/i).first()).toBeVisible();
  await expect(page).toHaveURL(/\/app\/orders\/\d+$/);

  await page
    .getByRole('link', { name: /seller products/i })
    .first()
    .click();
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
