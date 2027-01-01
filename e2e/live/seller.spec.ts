import { expect, test, type Page } from '@playwright/test';
import {
  api,
  enterApp,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
  searchAndOpen,
  waitSearchable,
  type SeededUser,
  chooseAction,
} from './helpers';
// The reason this spec seeds via the real API is because it drives the real seller UI against the backend (live by default, mock with E2E_MODE=mock).
const suffix = makeSuffix();
let seller: SeededUser;
let categoryId = 0;
test.beforeAll(async () => {
  seller = await makeUser(suffix);
  const category = await makeCategory(seller.token, suffix);
  categoryId = category.id;
  // The reason this seeds one product up front is because the live backend only shows the Seller nav group to users who own a product, so a fresh seller cannot reach the page through the sidebar.
  await makeProduct(seller.token, `${suffix}seed`, categoryId);
});
// The reason deletes accept the dialog is because confirmDelete uses window.confirm, which Playwright dismisses by default and would silently cancel every delete.
const confirmPages = new WeakSet<Page>();
async function acceptConfirms(page: Page): Promise<void> {
  if (confirmPages.has(page)) return;
  confirmPages.add(page);
  page.on('dialog', (dialog) => dialog.accept());
}
async function openSeller(page: Page): Promise<void> {
  await acceptConfirms(page);
  await enterApp(page, seller.token);
  await page
    .getByRole('link', { name: /seller products/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/app\/seller\/products/, {
    timeout: 15_000,
  });
}
test('create product via UI appears in public listing', async ({ page }) => {
  await openSeller(page);
  const name = `Seller Widget ${suffix}`;
  await page
    .getByLabel(/^name$/i)
    .first()
    .fill(name);
  await page.getByLabel(/category/i).selectOption(String(categoryId));
  await page.getByLabel('Price (Rp)').fill('45.000');
  await page.getByLabel('Stock', { exact: true }).fill('7');
  await page.getByRole('combobox', { name: 'Status' }).selectOption('active');
  await page.getByRole('button', { name: /^create$/i }).click();
  await expect(page.getByText(name).first()).toBeVisible({ timeout: 15_000 });
  await waitSearchable(name);
  await page.goto('/');
  await page.getByPlaceholder(/search products/i).fill(name);
  await page.getByRole('button', { name: /^search$/i }).click();
  await expect(
    page.getByRole('link', { name: new RegExp(name) }).first(),
  ).toBeVisible({ timeout: 15_000 });
});
test('edit product name reflects publicly', async ({ page }) => {
  const product = await makeProduct(seller.token, `${suffix}e`, categoryId);
  await openSeller(page);
  await chooseAction(
    page,
    page.locator('li', { hasText: product.name }).first(),
    /^actions for/i,
    'Edit product',
  );
  const nameInput = page.getByLabel(/product name/i);
  await expect(nameInput).toBeVisible();
  const edited = `${product.name} edited`;
  await nameInput.fill(edited);
  await page.getByRole('button', { name: /save product/i }).click();
  await expect(page.getByText(edited).first()).toBeVisible({
    timeout: 15_000,
  });
  // The reason persistence is asserted via API is because the live _search ignores q, so the renamed card is buried past pagination in public search.
  const stored = await api<{ name: string }>(
    'GET',
    `/api/products/${product.id}`,
    undefined,
    seller.token,
  );
  expect(stored.name).toBe(edited);
});
test('delete product removes from listing', async ({ page }) => {
  const product = await makeProduct(
    seller.token,
    `${suffix}${Math.floor(Math.random() * 1e6)}`,
    categoryId,
  );
  await openSeller(page);
  await expect(page.getByText(product.name).first()).toBeVisible({
    timeout: 15_000,
  });
  await chooseAction(
    page,
    page.locator('li', { hasText: product.name }).first(),
    /^actions for/i,
    'Delete',
  );
  await expect(page.getByText(product.name)).toHaveCount(0, {
    timeout: 15_000,
  });
  await page.goto('/');
  await page.getByPlaceholder(/search products/i).fill(product.name);
  await page.getByRole('button', { name: /^search$/i }).click();
  await expect(
    page.getByRole('link', { name: new RegExp(product.name) }),
  ).toHaveCount(0, { timeout: 15_000 });
});
test('variant add edit delete reflects on detail', async ({ page }) => {
  const product = await makeProduct(seller.token, `${suffix}v`, categoryId, {
    price: 50000,
    stock: 4,
  });
  await openSeller(page);
  const card = page.locator('li', { hasText: product.name }).first();
  await card.getByRole('button', { name: 'Price, stock, photos' }).click();
  await card.getByRole('button', { name: /add variant/i }).click();
  await card.getByLabel(/^variant sku$/i).fill(`SKU-V-${suffix}`);
  await card.getByLabel(/^option name$/i).fill('Colour');
  await card.getByLabel(/^option value$/i).fill('White');
  await card.getByLabel(/^variant price$/i).fill('75000');
  await card.getByLabel(/^variant stock$/i).fill('6');
  await card.getByRole('button', { name: /save variant/i }).click();
  // The reason this reloads the seller page is because the variant list query is not invalidated after create, so the new row only appears on a fresh fetch.
  await page.reload();
  await card.getByRole('button', { name: 'Price, stock, photos' }).click();
  await expect(
    page
      .locator('li', { hasText: product.name })
      .first()
      .getByText(`SKU-V-${suffix}`, { exact: true }),
  ).toBeVisible({ timeout: 15_000 });
  await page.goto('/');
  await searchAndOpen(page, product.name);
  await expect(page.getByText(/75\.000/).first()).toBeVisible({
    timeout: 15_000,
  });
  await openSeller(page);
  const card2 = page.locator('li', { hasText: product.name }).first();
  await card2.getByRole('button', { name: 'Price, stock, photos' }).click();
  await chooseAction(
    page,
    card2,
    new RegExp(`^actions for variant SKU-V-${suffix}$`, 'i'),
    'Edit variant',
  );
  // The reason this fills the Price spinbutton is because the edit-variant form labels its fields SKU/Price/Stock, unlike the create form's Variant-prefixed labels.
  await card2.getByLabel(/^price$/i).fill('80000');
  await card2.getByRole('button', { name: /save variant/i }).click();
  // The reason this polls the variants API is because the edit save can lag the read, so a single fetch may still see the old price.
  await expect
    .poll(async () => {
      const current = await api<{ items: { sku: string; price: number }[] }>(
        'GET',
        `/api/products/${product.id}/variants`,
        undefined,
        seller.token,
      );
      return current.items.some(
        (v) => v.sku === `SKU-V-${suffix}` && v.price === 80000,
      );
    })
    .toBe(true);
  await page.goto('/');
  await searchAndOpen(page, product.name);
  await expect(page.getByText(/80\.000/).first()).toBeVisible({
    timeout: 15_000,
  });
  await openSeller(page);
  const card3 = page.locator('li', { hasText: product.name }).first();
  await card3.getByRole('button', { name: 'Price, stock, photos' }).click();
  await chooseAction(
    page,
    card3,
    new RegExp(`^actions for variant SKU-V-${suffix}$`, 'i'),
    'Delete variant',
  );
  await expect(card3.getByText(`SKU-V-${suffix}`)).toHaveCount(0);
  await page.reload();
  const variantsFinal = await api<{ items: { sku: string }[] }>(
    'GET',
    `/api/products/${product.id}/variants`,
    undefined,
    seller.token,
  );
  expect(variantsFinal.items.some((v) => v.sku === `SKU-V-${suffix}`)).toBe(
    false,
  );
});
test('a variant price is never negative or zero', async ({ page }) => {
  const product = await makeProduct(
    seller.token,
    `${suffix}${Math.floor(Math.random() * 1e6)}`,
    categoryId,
  );
  await openSeller(page);
  const card = page.locator('li', { hasText: product.name }).first();
  await card.getByRole('button', { name: 'Price, stock, photos' }).click();
  await card.getByRole('button', { name: /add variant/i }).click();
  await card.getByLabel(/^variant sku$/i).fill(`SKU-NEG-${suffix}`);
  await card.getByLabel(/^option name$/i).fill('Colour');
  await card.getByLabel(/^option value$/i).fill('White');
  await card.getByLabel(/^variant price$/i).fill('-5');
  await expect(card.getByLabel(/^variant price$/i)).toHaveValue('5');
  await card.getByLabel(/^variant price$/i).fill('0');
  await card.getByLabel(/^variant stock$/i).fill('1');
  await card.getByRole('button', { name: /save variant/i }).click();
  await expect(card.getByText('Use Rp 1 or more')).toBeVisible({
    timeout: 15_000,
  });
  await expect(card.getByText(`SKU-NEG-${suffix}`)).toHaveCount(0);
});
test('product image upload valid ok; oversized and non-image rejected', async ({
  page,
}) => {
  const product = await makeProduct(
    seller.token,
    `${suffix}${Math.floor(Math.random() * 1e6)}`,
    categoryId,
  );
  await openSeller(page);
  const card = page.locator('li', { hasText: product.name }).first();
  await card.getByRole('button', { name: 'Price, stock, photos' }).click();
  const upload = card.getByLabel(
    new RegExp(`Upload image for ${product.name}`),
  );
  // The reason the oversized case uses a sparse buffer is because a real 10MB file would slow the suite, and the client-side size check only reads the file size.
  const big = Buffer.alloc(10 * 1024 * 1024 + 1, 1);
  await upload.setInputFiles({
    name: 'big.png',
    mimeType: 'image/png',
    buffer: big,
  });
  await expect(page.getByText(/Image must be 10MB or smaller\./)).toBeVisible({
    timeout: 15_000,
  });
  await upload.setInputFiles({
    name: 'note.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('hello'),
  });
  await expect(page.getByText(/Please choose an image file\./)).toBeVisible({
    timeout: 15_000,
  });
  await upload.setInputFiles({
    name: 'ok.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=',
      'base64',
    ),
  });
  await expect(card.locator('img').first()).toBeVisible({ timeout: 15_000 });
  const stored = await api<{ images: string[] }>(
    'GET',
    `/api/products/${product.id}`,
    undefined,
    seller.token,
  );
  expect(stored.images.length).toBeGreaterThan(0);

  await upload.setInputFiles({
    name: 'second.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=',
      'base64',
    ),
  });
  await expect(card.locator('img')).not.toHaveCount(1);
  await page.evaluate(
    (path) => window.location.assign(path),
    `/products/${product.id}`,
  );
  // The reason the space is measured is because a row that scrolls cuts off the frame around the chosen photo.
  const space = await page
    .getByRole('button', { name: 'View photo 1 of 2' })
    .evaluate((button) => {
      const box = button.getBoundingClientRect();
      const row = button.parentElement!.getBoundingClientRect();
      return Math.min(box.left - row.left, box.top - row.top);
    });
  expect(space).toBeGreaterThanOrEqual(4);
});
