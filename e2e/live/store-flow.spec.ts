import { expect, test } from '@playwright/test';

import {
  enterApp,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
  searchAndOpen,
  seedAuthCookies,
  chooseAction,
} from './helpers';

// The reason this spec seeds via the real API is because it drives the real UI against the live backend (npm run test:e2e:live, VITE_APP_API_URL default http://localhost:23001).

test('buyer buys a product and seller sees variant manager', async ({
  page,
}) => {
  const suffix = makeSuffix();
  const user = await makeUser(suffix);
  const token = user.token;
  const seller = await makeUser(`shop${suffix}`);

  const category = await makeCategory(seller.token, suffix);
  const product = await makeProduct(seller.token, suffix, category.id);

  await seedAuthCookies(page, token);
  await page.goto('/');
  await searchAndOpen(page, product.name);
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
  // The reason this re-clicks Place order until the URL leaves checkout is because the backend rate-limits order creation (429 toast), and checkout goes back to the cart on failure.
  for (let attempt = 0; attempt < 4; attempt++) {
    await page.getByRole('button', { name: /place order/i }).click();
    const left = await page
      .waitForURL(/\/app\/orders(\/\d+)?$/, { timeout: 8_000 })
      .then(() => true)
      .catch(() => false);
    if (left) break;
    await page.getByRole('link', { name: /checkout/i }).click();
  }
  await expect(page).toHaveURL(/\/app\/orders(\/\d+)?$/);
  // The reason this opens the order only when still on the list is because checkout auto-pays and lands on the detail page when payment succeeds, with status Paid.
  if (page.url().endsWith('/app/orders')) {
    await page.getByRole('link', { name: /pending payment/i }).click();
  }
  // The reason this waits for either state is because the page has none of them while the order loads.
  await expect(
    page
      .getByText(/^paid$/i)
      .or(page.getByRole('button', { name: /pay now/i }))
      .first(),
  ).toBeVisible();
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

  await enterApp(page, seller.token);
  await page
    .getByRole('link', { name: /seller products/i })
    .first()
    .click();
  await expect(
    page.getByText(new RegExp(`Widget ${suffix}`)).first(),
  ).toBeVisible();
  await chooseAction(page, page, /^actions for/i, 'Edit product');
  const nameInput = page.getByLabel(/product name/i);
  await expect(nameInput).toBeVisible();
  await nameInput.fill(`Widget ${suffix} edited`);
  await page.getByRole('button', { name: /save product/i }).click();
  await expect(page.getByText(`Widget ${suffix} edited`).first()).toBeVisible();

  await page.getByRole('button', { name: 'Photos and stock' }).first().click();
  await expect(
    page.getByRole('button', { name: /add variant/i }).first(),
  ).toBeVisible();
});
