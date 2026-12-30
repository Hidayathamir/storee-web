import { expect, test, type Page } from '@playwright/test';
import {
  adminToken,
  api,
  enterApp,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
  searchAndOpen,
  type SeededUser,
} from './helpers';
// The reason this spec seeds via the real API is because it drives the real seller promo UI against the backend (live by default, mock with E2E_MODE=mock).
const suffix = makeSuffix();
let seller: SeededUser;
let categoryId = 0;
let productId = 0;
let productName = '';
let variantId = 0;
// The reason this moves the clock is because a datetime-local field takes the time of the user, not UTC.
const toLocal = (d: Date) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
const confirmPages = new WeakSet<Page>();
// The reason deletes accept the dialog is because confirmDelete uses window.confirm, which Playwright dismisses by default and would silently cancel every delete.
async function acceptConfirms(page: Page): Promise<void> {
  if (confirmPages.has(page)) return;
  confirmPages.add(page);
  page.on('dialog', (dialog) => dialog.accept());
}
test.beforeAll(async () => {
  seller = await makeUser(suffix);
  const category = await makeCategory(seller.token, suffix);
  categoryId = category.id;
  const product = await makeProduct(seller.token, suffix, categoryId, {
    price: 100000,
    stock: 10,
  });
  productId = product.id;
  productName = product.name;
  variantId = product.variantId;
});
async function openSellerPage(
  page: Page,
  name: RegExp,
  token = seller.token,
): Promise<void> {
  await acceptConfirms(page);
  await enterApp(page, token);
  await page.getByRole('link', { name }).first().click();
  await expect(
    page.getByRole('heading', { name: /seller|categories/i }).first(),
  ).toBeVisible({
    timeout: 15_000,
  });
}
test('category create edit delete', async ({ page }) => {
  await openSellerPage(page, /^categories$/i, await adminToken());
  const catName = `PromoCat${suffix}`;
  await page
    .getByLabel(/^name$/i)
    .first()
    .fill(catName);
  await page.getByRole('button', { name: /^create$/i }).click();
  // The reason this scopes to paragraphs is because the parent-category select also contains the new name as a hidden option, which matches getByText first.
  await expect(page.locator('p', { hasText: catName }).first()).toBeVisible({
    timeout: 15_000,
  });
  const row = page.locator('li', { hasText: catName }).last();
  await row.getByRole('button', { name: /^edit$/i }).click();
  const edited = `${catName}X`;
  // The reason this fills the page-level Name field is because the edit form renders outside the row wrapper matched above, so the scoped locator misses it.
  await page
    .getByLabel(/^name$/i)
    .last()
    .fill(edited);
  await page.getByRole('button', { name: /^save$/i }).click();
  await expect(page.locator('p', { hasText: edited }).first()).toBeVisible({
    timeout: 15_000,
  });
  await row
    .getByRole('button', { name: /^delete$/i })
    .first()
    .click();
  await page.reload();
  await expect(page.locator('p', { hasText: edited })).toHaveCount(0, {
    timeout: 15_000,
  });
  const listed = await api<{ id: number; name: string }[]>(
    'GET',
    '/api/categories',
    undefined,
    seller.token,
  );
  expect(listed.some((c) => c.name === edited)).toBe(false);
});
test('flash sale create edit delete', async ({ page }) => {
  // The reason this test has its own product is because a product is in one flash sale at a time.
  const own = await makeProduct(seller.token, `own${suffix}`, categoryId, {
    price: 100000,
    stock: 10,
  });
  await openSellerPage(page, /flash sales/i);
  const saleName = `Sale${suffix}`;
  const starts = new Date(Date.now() + 3600 * 1000);
  const ends = new Date(Date.now() + 2 * 3600 * 1000);
  await page.getByLabel(/^name$/i).fill(saleName);
  await page.getByLabel(/starts at/i).fill(toLocal(starts));
  await page.getByLabel(/ends at/i).fill(toLocal(ends));
  await page.locator('select').first().selectOption(String(own.variantId));
  await page.getByLabel(/flash price/i).fill('80000');
  await page.getByLabel(/flash stock/i).fill('3');
  await page
    .getByRole('button', { name: /create/i })
    .first()
    .click();
  await expect(page.getByText(saleName).first()).toBeVisible({
    timeout: 15_000,
  });
  const row = page
    .locator('div', { hasText: saleName })
    .filter({ has: page.getByRole('button', { name: /^edit$/i }) })
    .last();
  await row.getByRole('button', { name: /^edit$/i }).click();
  const edited = `${saleName}X`;
  await page.getByLabel(/sale name/i).fill(edited);
  await page.getByRole('button', { name: /save sale/i }).click();
  await expect(page.locator('p', { hasText: edited }).first()).toBeVisible({
    timeout: 15_000,
  });
  await row
    .getByRole('button', { name: /^delete$/i })
    .first()
    .click();
  await page.reload();
  await expect(page.locator('p', { hasText: edited })).toHaveCount(0, {
    timeout: 15_000,
  });
});
test('active flash sale shows discount to buyer', async ({ page }) => {
  const starts = new Date(Date.now() - 3600 * 1000).toISOString();
  const ends = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
  await api(
    'POST',
    '/api/flash-sales',
    {
      name: `Active${suffix}`,
      starts_at: starts,
      ends_at: ends,
      variants: [{ variant_id: variantId, flash_price: 90000, flash_stock: 3 }],
    },
    seller.token,
  );
  await page.goto('/');
  await searchAndOpen(page, productName);
  // The reason this asserts the flash price text is because the detail page shows the discounted price while the sale window is active, so 90.000 must replace the regular 100.000.
  await expect(page.getByText(/90\.000/).first()).toBeVisible({
    timeout: 15_000,
  });
});
test('flash sale invalid dates rejected', async ({ page }) => {
  await openSellerPage(page, /flash sales/i);
  const starts = new Date(Date.now() + 2 * 3600 * 1000);
  const ends = new Date(Date.now() - 3600 * 1000);
  await page.getByLabel(/^name$/i).fill(`Bad${suffix}`);
  await page.getByLabel(/starts at/i).fill(toLocal(starts));
  await page.getByLabel(/ends at/i).fill(toLocal(ends));
  await page.locator('select').first().selectOption(String(variantId));
  await page.getByLabel(/flash price/i).fill('80000');
  await page.getByLabel(/flash stock/i).fill('3');
  await page
    .getByRole('button', { name: /create/i })
    .first()
    .click();
  await expect(
    page.getByText(/end.*after|invalid|must be.*after|before/i).first(),
  ).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(`Bad${suffix}`)).toHaveCount(0);
});
test('voucher create delete via UI', async ({ page }) => {
  await openSellerPage(page, /vouchers/i);
  const code = `UI${suffix}`.toUpperCase().slice(0, 20);
  await page.getByLabel(/^code$/i).fill(code);
  await page.getByLabel(/discount value/i).fill('15');
  await page.getByLabel(/expires at/i).fill('2030-01-01T00:00');
  await page
    .getByRole('button', { name: /create/i })
    .first()
    .click();
  await expect(page.getByText(code).first()).toBeVisible({ timeout: 15_000 });
  await page
    .locator('li', { hasText: code })
    .last()
    .getByRole('button', { name: /^delete$/i })
    .first()
    .click();
  await page.reload();
  await expect(page.getByText(code)).toHaveCount(0, { timeout: 15_000 });
});
test('voucher percent over 100 rejected', async ({ page }) => {
  await openSellerPage(page, /vouchers/i);
  await page
    .getByLabel(/^code$/i)
    .fill(`OVER${suffix}`.toUpperCase().slice(0, 20));
  await page.getByLabel(/discount type/i).selectOption('percent');
  await page.getByLabel(/discount value/i).fill('150');
  await page.getByLabel(/expires at/i).fill('2030-01-01T00:00');
  await page
    .getByRole('button', { name: /create/i })
    .first()
    .click();
  await expect(
    page.getByText(/Percent discount must be at most 100/),
  ).toBeVisible({ timeout: 15_000 });
});
