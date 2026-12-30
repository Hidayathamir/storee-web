import { type Locator, expect, type Page } from '@playwright/test';

// Shared seeding for live specs: real API (npm run test:e2e:live, VITE_APP_API_URL default http://localhost:23001).
export const E2E_MODE: 'mock' | 'live' =
  process.env.E2E_MODE === 'mock' ? 'mock' : 'live';
export const API =
  E2E_MODE === 'mock'
    ? (process.env.E2E_MOCK_API_URL ?? 'http://localhost:8080')
    : (process.env.VITE_APP_API_URL ?? 'http://localhost:23001');
export const PASSWORD = 'Password123456!';

export function makeSuffix(): string {
  return `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
}

type Envelope<T> = { data: T };

export async function api<T>(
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

export interface SeededUser {
  username: string;
  email: string;
  password: string;
  token: string;
}

export async function makeUser(sfx: string): Promise<SeededUser> {
  const username = `e2e${sfx}`;
  const email = `${username}@example.com`;
  await api('POST', '/api/users', {
    username,
    name: 'E2E Tester',
    email,
    password: PASSWORD,
  });
  const login = await api<{ token: string }>('POST', '/api/users/_login', {
    username,
    password: PASSWORD,
  });
  return { username, email, password: PASSWORD, token: login.token };
}

let cachedAdminToken = '';

// The reason an existing account is used is because no API can make an admin; `make seed` creates this one.
export async function adminToken(): Promise<string> {
  if (!cachedAdminToken) {
    const login = await api<{ token: string }>('POST', '/api/users/_login', {
      username: process.env.E2E_ADMIN_USERNAME ?? 'admin_storee',
      password: process.env.E2E_ADMIN_PASSWORD ?? 'password1234',
    });
    cachedAdminToken = login.token;
  }
  return cachedAdminToken;
}

// The reason specs wait here is because the backend updates search from an event, a few seconds after the write.
export async function waitSearchable(name: string): Promise<void> {
  await expect
    .poll(
      async () => {
        const found = await api<{ items: { name: string }[] }>(
          'GET',
          `/api/products/_search?q=${encodeURIComponent(name)}`,
        );
        return found.items.some((p) => p.name === name);
      },
      { timeout: 30_000, intervals: [500, 1000, 2000] },
    )
    .toBe(true);
}

export async function makeCategory(
  _sellerToken: string,
  sfx: string,
): Promise<{ id: number }> {
  return api<{ id: number }>(
    'POST',
    '/api/categories',
    { name: `Cat${sfx}`, slug: `cat-${sfx}` },
    await adminToken(),
  );
}

export interface SeededProduct {
  id: number;
  name: string;
  variantId: number;
}

export async function makeProduct(
  token: string,
  sfx: string,
  categoryId: number,
  over?: { name?: string; price?: number; stock?: number },
): Promise<SeededProduct> {
  const name = over?.name ?? `Widget ${sfx}`;
  const product = await api<{ id: number }>(
    'POST',
    '/api/products',
    {
      name,
      slug: `widget-${sfx}`,
      category_id: categoryId,
      description: 'e2e seed',
      status: 'active',
      images: [],
    },
    token,
  );
  const variant = await api<{ id: number }>(
    'POST',
    `/api/products/${product.id}/variants`,
    {
      sku: `SKU-${sfx}`,
      price: over?.price ?? 100000,
      stock: over?.stock ?? 5,
      options: [{ name: 'Size', value: 'M' }],
    },
    token,
  );
  await waitSearchable(name);
  return { id: product.id, name, variantId: variant.id };
}

export async function makeVoucher(
  token: string,
  sfx: string,
  over?: Record<string, unknown>,
): Promise<{ code: string }> {
  return api<{ code: string }>(
    'POST',
    '/api/vouchers',
    {
      code: `SAVE${sfx}`.slice(0, 20).toUpperCase(),
      discount_type: 'percent',
      discount_value: 10,
      min_spend: 0,
      usage_limit: 100,
      expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      ...over,
    },
    token,
  );
}

export async function makeAddress(
  token: string,
  over?: Record<string, unknown>,
): Promise<{ id: number }> {
  return api<{ id: number }>(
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
      detail: 'Jl. Merdeka 1',
      ...over,
    },
    token,
  );
}

// The reason this enters the app with the seeded cookie is because the _login rate-limit window lasts minutes, so UI login retries dominate test time, and Playwright addCookies can set the HttpOnly access_token that page JavaScript cannot.
export async function seedAuthCookies(
  page: Page,
  token: string,
): Promise<void> {
  const hosts = new Set(['localhost']);
  try {
    hosts.add(new URL(API).hostname);
  } catch {}
  await page.context().addCookies(
    [...hosts].map((domain) => ({
      name: 'access_token',
      value: token,
      domain,
      path: '/',
      httpOnly: true,
      sameSite: 'Lax' as const,
    })),
  );
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('storee-session', '1');
    } catch {}
  });
}

// The reason this returns one order is because these specs buy from one shop; a cart with more shops gives one order per shop.
export async function placeOrder(
  token: string,
  addressId: number,
): Promise<{ id: number }> {
  const checkout = await api<{ orders: { id: number }[] }>(
    'POST',
    '/api/orders',
    { address_id: addressId },
    token,
  );
  return checkout.orders[0];
}

export async function payOrder(token: string, orderId: number): Promise<void> {
  const payment = await api<{ id: number; token: string }>(
    'POST',
    `/api/orders/${orderId}/pay`,
    { method: 'mock_card' },
    token,
  );
  await api(
    'POST',
    `/api/payments/${payment.id}/confirm?token=${encodeURIComponent(payment.token)}`,
    {},
    token,
  );
}

export async function chooseAction(
  page: Page,
  scope: Page | Locator,
  menu: RegExp,
  action: string,
): Promise<void> {
  await scope.getByRole('button', { name: menu }).first().click();
  await page.getByRole('menuitem', { name: action, exact: true }).click();
}

export async function enterApp(page: Page, token: string): Promise<void> {
  await seedAuthCookies(page, token);
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: /^my account$/i })
    .click();
  await expect(page).toHaveURL(/\/app/, { timeout: 15_000 });
  await expect(
    page.getByRole('link', { name: /notifications/i }).first(),
  ).toBeVisible();
}

export async function searchAndOpen(
  page: Page,
  productName: string,
): Promise<void> {
  await page.getByPlaceholder(/search products/i).fill(productName);
  await page.getByRole('button', { name: /^search$/i }).click();
  await page
    .getByRole('link', {
      name: new RegExp(productName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
    })
    .first()
    .click();
}

export async function loginUI(
  page: Page,
  creds: { username: string; password: string },
): Promise<void> {
  // The reason this seeds a sentinel cookie in mock mode is because MSW re-attaches cookies stored from earlier seeding logins, and the mock trusts only the browser's first cookie pair, so an explicit logged-out value must come first.
  if (E2E_MODE === 'mock') {
    await seedAuthCookies(page, 'logged-out');
  }
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('storee-session', '1');
    } catch {}
  });
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: /^log in$/i })
    .click();
  await page.getByLabel(/username/i).fill(creds.username);
  await page.getByLabel(/^password/i).fill(creds.password);
  // The reason this retries with backoff is because the backend rate-limits login (429/internal error toast), so one retry is not enough.
  for (let attempt = 0; attempt < 6; attempt++) {
    await page.getByRole('button', { name: /log in/i }).click();
    const ok = await page
      .waitForURL(/\/(app|products)/, { timeout: 8_000 })
      .then(() => true)
      .catch(() => false);
    if (ok) break;
    await page.waitForTimeout(2_500 * (attempt + 1));
  }
  await expect(page).toHaveURL(/\/(app|products)/, { timeout: 15_000 });
  await expect
    .poll(async () =>
      (await page.context().cookies()).some((c) => c.name === 'access_token'),
    )
    .toBe(true);
  // The reason this clicks Dashboard and waits for the sidebar is because login can land on the public storefront, which has no sidebar, so navigation must start from the app layout.
  if (!page.url().includes('/app')) {
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: /^my account$/i })
      .click();
    await expect(page).toHaveURL(/\/app/, { timeout: 15_000 });
  }
  await expect(
    page.getByRole('link', { name: /notifications/i }).first(),
  ).toBeVisible();
}

// resetLink returns the page address in the password reset email. The mock API sends no email.
export const resetLink = async (email: string): Promise<string> => {
  if (E2E_MODE === 'mock')
    return `/auth/reset-password#token=${email}~${PASSWORD}`;
  const mailpit = process.env.E2E_MAILPIT_URL ?? 'http://localhost:28025';
  for (let i = 0; i < 60; i++) {
    const list = await fetch(
      `${mailpit}/api/v1/search?query=${encodeURIComponent(`to:"${email}" subject:"Reset your password"`)}`,
    ).then((res) => res.json());
    if (list.messages?.length) {
      const mail = await fetch(
        `${mailpit}/api/v1/message/${list.messages[0].ID}`,
      ).then((res) => res.json());
      const match = /\/auth\/reset-password#token=\S+/.exec(mail.Text);
      if (match) return match[0];
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`no password reset email for ${email}`);
};

// openEmailLink leaves the page first, as a link in an email does.
export const openEmailLink = async (page: Page, link: string) => {
  await page.goto('about:blank');
  await page.goto(link);
};

export async function addToCart(page: Page): Promise<void> {
  await page.getByRole('button', { name: /add to cart/i }).click();
  await page.getByRole('button', { name: /view cart/i }).click();
  await expect(page).toHaveURL(/\/app\/cart/, { timeout: 15_000 });
}

export async function chooseRegion(scope: Page | Locator): Promise<void> {
  await scope.locator('select[name="province"]').selectOption('DKI Jakarta');
  await scope.locator('select[name="city"]').selectOption('Kota Jakarta Pusat');
  await scope.locator('select[name="district"]').selectOption('Gambir');
}
