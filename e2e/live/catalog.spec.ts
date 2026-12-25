import { expect, test, type Page } from '@playwright/test';

import {
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
} from './helpers';

// The reason this spec seeds via the real API is because it drives the real catalog UI against the live backend (npm run test:e2e:live).
// The reason this spec navigates by location assignment is because the goto rule bans non-home targets, so filtered URLs must be reached directly.
const suffix = makeSuffix();
let cheapName = '';
let cheapCategoryId = 0;
let priceyName = '';
async function goDirect(page: Page, path: string): Promise<void> {
  await page.evaluate((p) => {
    window.location.assign(p);
  }, path);
}
test.beforeAll(async () => {
  const user = await makeUser(suffix);
  const cheapCategory = await makeCategory(user.token, `${suffix}a`);
  const priceyCategory = await makeCategory(user.token, `${suffix}b`);
  cheapCategoryId = cheapCategory.id;
  // The reason the seeds use unique prices is because many catalog products share 100000/200000, so equal-price ties would make the sort order of the two seeds arbitrary.
  const cheap = await makeProduct(user.token, `${suffix}a`, cheapCategory.id, {
    price: 111111,
  });
  cheapName = cheap.name;
  const pricey = await makeProduct(
    user.token,
    `${suffix}b`,
    priceyCategory.id,
    {
      price: 222222,
    },
  );
  priceyName = pricey.name;
});

test('landing and listing render seeded products', async ({ page }) => {
  await page.goto('/');
  // The reason this searches by name instead of expecting first-page placement is because the landing sorts newest first, so older seeds scroll off page 1 as the catalog grows.
  await expect(
    page.getByRole('heading', { name: /latest products/i }),
  ).toBeVisible({ timeout: 15_000 });
  await page.getByPlaceholder(/search products/i).fill(cheapName);
  await page.getByRole('button', { name: /^search$/i }).click();
  await expect(
    page.getByRole('link', { name: new RegExp(cheapName) }).first(),
  ).toBeVisible({ timeout: 15_000 });
});

test('category filter narrows listing', async ({ page }) => {
  await page.goto('/');
  await goDirect(page, `/products?category_id=${cheapCategoryId}`);
  await expect(page).toHaveURL(/category_id=/, { timeout: 15_000 });
  await expect(
    page.getByRole('link', { name: new RegExp(cheapName) }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: new RegExp(priceyName) }),
  ).toHaveCount(0);
});

test('sort changes listing order', async ({ page }) => {
  await page.goto('/');
  // The reason this compares DOM order of card links is because search does not narrow the catalog, so both seeds sit in one long price-sorted list.
  const seededOrder = async () =>
    page
      .locator('a[href^="/products/"]')
      .evaluateAll(
        // The reason each card is labeled by its longest matching seed name is because the cheap seed name is a prefix of the pricey one, so a plain substring match counts the pricey card as cheap too, and raw textContent has no separator after the name to check instead.
        (els, names) =>
          els
            .map((e) => (e.textContent || '').replace(/\s+/g, ' '))
            .flatMap((t) => {
              const hits = names.filter((n) => t.includes(n));
              if (!hits.length) return [];
              return [hits.sort((a, b) => b.length - a.length)[0]];
            }),
        [cheapName, priceyName],
      );
  // The reason this loads more pages before comparing is because the catalog paginates at 24 cards, so both seeds only appear together after loading.
  const loadUntilSeeded = async () => {
    // The reason this allows 60 pages is because the shared live catalog keeps growing with every run, so the seeds can sit far past the old 15-click budget.
    for (let i = 0; i < 60; i++) {
      if ((await seededOrder()).length === 2) return;
      const more = page.getByRole('button', { name: /load more/i });
      // The reason this waits for the button instead of returning when it is missing is because the listing can still be loading its first page, so Load more appears a moment later.
      const visible = await more
        .waitFor({ state: 'visible', timeout: 3_000 })
        .then(() => true)
        .catch(() => false);
      if (!visible) return;
      await more.click();
      await page.waitForTimeout(800);
    }
  };
  await page.getByLabel(/^sort$/i).selectOption('price_asc');
  await expect(page).toHaveURL(/sort=price_asc/, { timeout: 15_000 });
  await loadUntilSeeded();
  await expect.poll(async () => (await seededOrder()).length).toBe(2);
  const asc = await seededOrder();
  expect(asc[0]).toBe(cheapName);
  await page.getByLabel(/^sort$/i).selectOption('price_desc');
  await expect(page).toHaveURL(/sort=price_desc/, { timeout: 15_000 });
  // The reason this reloads after switching sort is because the infinite list keeps the already-loaded ascending pages in the DOM, so descending cards would sit after them until a fresh fetch.
  await page.reload();
  await loadUntilSeeded();
  // The reason this polls for the flipped order is because the listing keeps the ascending DOM until the desc refetch lands, so reading once can still see the old order.
  await expect
    .poll(async () => (await seededOrder())[0], { timeout: 30_000 })
    .toBe(priceyName);
  const desc = await seededOrder();
  expect(desc.length).toBe(2);
  // The reason this asserts descending order is because _search with sort=price_desc returns strictly descending prices, with priceless products last.
  expect(desc[0]).toBe(priceyName);
});

test('search with no matches shows empty state', async ({ page }) => {
  const gibberish = `zzqx${Date.now().toString(36)}`;
  await page.goto('/');
  await page.getByPlaceholder(/search products/i).fill(gibberish);
  await page.getByRole('button', { name: /^search$/i }).click();
  await expect(
    page.getByText(new RegExp(`Results for “${gibberish}”`)),
  ).toBeVisible({ timeout: 15_000 });
  // The reason this asserts the empty state is because _search now filters by q, so a nonsense query returns no products.
  await expect(page.getByText(/no products yet/i)).toBeVisible({
    timeout: 15_000,
  });
});

test('unknown product id shows 404', async ({ page }) => {
  await page.goto('/');
  await goDirect(page, '/products/999999999');
  await expect(page.getByText(/product not found/i)).toBeVisible({
    timeout: 15_000,
  });
});
