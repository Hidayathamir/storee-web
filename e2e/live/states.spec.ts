import { expect, test } from '@playwright/test';
import {
  api,
  enterApp,
  makeAddress,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
} from './helpers';
// The reason this spec seeds via the real API is because it drives the real UI states against the backend (live by default, mock with E2E_MODE=mock).
test('empty states render', async ({ page }) => {
  const user = await makeUser(makeSuffix());
  await enterApp(page, user.token);
  await page.evaluate(() => window.location.assign('/app/orders'));
  await expect(page.getByText(/no orders yet/i)).toBeVisible({
    timeout: 15_000,
  });
  await page.evaluate(() => window.location.assign('/app/notifications'));
  await expect(page.getByText(/no notifications/i)).toBeVisible({
    timeout: 15_000,
  });
  await page.evaluate(() => window.location.assign('/app/addresses'));
  await expect(page.getByText(/no addresses yet/i)).toBeVisible({
    timeout: 15_000,
  });
});
test('unknown route shows 404', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => window.location.assign('/definitely-not-a-route'));
  await expect(page.getByText(/404 - not found/i)).toBeVisible({
    timeout: 15_000,
  });
});
test('slow route eventually renders', async ({ page }) => {
  // The reason this delays the catalog API is because the listing must keep its loading state until data arrives, then render the seeded card.
  await page.route('**/api/products/_search*', async (route) => {
    await new Promise((r) => setTimeout(r, 3000));
    await route.continue();
  });
  await page.goto('/');
  // The reason this asserts a product card link is because the delayed _search is the landing listing itself, so its cards appearing proves the slow route eventually rendered.
  await expect(page.locator('a[href^="/products/"]').first()).toBeVisible({
    timeout: 15_000,
  });
});
test('full purchase smoke (regression)', async ({ page }) => {
  const suffix = makeSuffix();
  const seller = await makeUser(suffix);
  const category = await makeCategory(seller.token, suffix);
  const product = await makeProduct(seller.token, suffix, category.id);
  const buyer = await makeUser(makeSuffix());
  const address = await makeAddress(buyer.token);
  await api(
    'POST',
    '/api/cart/items',
    { variant_id: product.variantId, quantity: 1 },
    buyer.token,
  );
  const order = await api<{ id: number }>(
    'POST',
    '/api/orders',
    { address_id: address.id },
    buyer.token,
  );
  await enterApp(page, buyer.token);
  await page.evaluate(() => window.location.assign('/app/orders'));
  await expect(
    page.getByRole('link', { name: new RegExp(`Order #${order.id}\\b`) }),
  ).toBeVisible({ timeout: 15_000 });
});
