import { expect, test, type Page } from '@playwright/test';

import {
  chooseRegion,
  API,
  api,
  enterApp,
  makeAddress,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
  PASSWORD,
} from './helpers';

// The reason this spec seeds via the real API is because it drives the real account UI against the live backend (npm run test:e2e:live).
const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=',
  'base64',
);

async function openAddresses(page: Page, token: string): Promise<void> {
  await enterApp(page, token);
  await page
    .getByRole('link', { name: /addresses/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/app\/addresses/, { timeout: 15_000 });
}

test('address create edit delete via UI', async ({ page }) => {
  const user = await makeUser(makeSuffix());
  await openAddresses(page, user.token);
  await expect(page.getByText(/no addresses yet/i)).toBeVisible({
    timeout: 15_000,
  });
  const addForm = page.locator('section', { hasText: 'Add address' }).last();
  await addForm.getByLabel(/recipient name/i).fill('E2E Tester');
  await addForm.getByLabel(/^phone$/i).fill('081234567890');
  await chooseRegion(addForm);
  await addForm.getByLabel(/postal code/i).fill('10110');
  await addForm.getByLabel(/full address/i).fill('Jl. Merdeka 1');
  await addForm.getByRole('button', { name: /^add$/i }).click();
  await expect(page.getByText(/Jl\. Merdeka 1/).first()).toBeVisible({
    timeout: 15_000,
  });
  await page.getByText(/^edit$/i).click();
  // The reason this scopes the edit fill to the card is because the add-address form further down the page shares the same field labels.
  const card = page
    .locator('div.rounded.border')
    .filter({ hasText: 'Jl. Merdeka 1' })
    .first();
  await card.getByLabel(/full address/i).fill('Jl. Merdeka 99');
  await page.getByRole('button', { name: /save changes/i }).click();
  await expect(page.getByText(/Jl\. Merdeka 99/).first()).toBeVisible({
    timeout: 15_000,
  });
  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: /^delete$/i }).click();
  await expect(page.getByText(/no addresses yet/i)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(/Jl\. Merdeka 99/)).toHaveCount(0);
});

test('set default; deleting default promotes another', async ({ page }) => {
  const user = await makeUser(makeSuffix());
  const first = await makeAddress(user.token, {
    detail: 'Jl. First 1',
    recipient_name: 'First User',
  });
  await makeAddress(user.token, {
    detail: 'Jl. Second 2',
    recipient_name: 'Second User',
    label: 'office',
  });
  await openAddresses(page, user.token);
  await expect(page.getByText(/First User/).first()).toBeVisible({
    timeout: 15_000,
  });
  const secondCard = page
    .locator('div.rounded.border')
    .filter({ hasText: 'Second User' })
    .first();
  await secondCard.getByRole('button', { name: /set default/i }).click();
  await expect(page.getByText(/Second User/).first()).toBeVisible();
  await expect(secondCard.getByText(/default/)).toBeVisible({
    timeout: 15_000,
  });
  page.once('dialog', (dialog) => void dialog.accept());
  await secondCard.getByRole('button', { name: /^delete$/i }).click();
  await expect(page.getByText(/Second User/)).toHaveCount(0);
  // The reason this asserts the survivor becomes default is because the backend promotes another address when the default is deleted.
  await expect(page.getByText(/First User.*default/)).toBeVisible({
    timeout: 15_000,
  });
  expect(first.id).toBeGreaterThan(0);
});

test('default address preselected at checkout', async ({ page }) => {
  const suffix = makeSuffix();
  const seller = await makeUser(suffix);
  const category = await makeCategory(seller.token, suffix);
  const product = await makeProduct(seller.token, suffix, category.id);
  const buyer = await makeUser(makeSuffix());
  await makeAddress(buyer.token, { detail: 'Jl. Default 7' });
  await api(
    'POST',
    '/api/cart/items',
    { variant_id: product.variantId, quantity: 1 },
    buyer.token,
  );
  await enterApp(page, buyer.token);
  await page.getByRole('link', { name: /cart/i }).first().click();
  await page.getByRole('link', { name: /^checkout/i }).click();
  await expect(page.getByRole('heading', { name: /checkout/i })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(/Jl\. Default 7/).first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(/no saved address yet/i)).toHaveCount(0);
});

test('profile update persists after reload', async ({ page }) => {
  const user = await makeUser(makeSuffix());
  const bio = `Bio ${makeSuffix()}`;
  await enterApp(page, user.token);
  await page
    .getByRole('link', { name: /profile/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/app\/profile/, { timeout: 15_000 });
  await page.getByLabel(/bio/i).fill(bio);
  await page.getByRole('button', { name: /^save$/i }).click();
  await expect(page.getByText('Profile saved')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel(/bio/i)).toHaveValue(bio, { timeout: 15_000 });
});

test('change password wrong current rejected; correct works', async ({
  page,
}) => {
  const user = await makeUser(makeSuffix());
  const newPassword = 'NewPassword12345!';
  await enterApp(page, user.token);
  await page
    .getByRole('link', { name: /profile/i })
    .first()
    .click();
  await page.getByLabel(/new password/i).fill(newPassword);
  await page.getByLabel(/current password/i).fill('WrongCurrent123!');
  await page.getByRole('button', { name: /^change password$/i }).click();
  await expect(page.getByText('Your current password is wrong.')).toBeVisible();
  const stillOld = await fetch(`${API}/api/users/_login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: user.username,
      password: PASSWORD,
    }),
  });
  expect(stillOld.status).toBe(200);
  await page.getByLabel(/current password/i).fill(PASSWORD);
  await page.getByRole('button', { name: /^change password$/i }).click();
  await expect(page.getByText('Password changed')).toBeVisible();
  await expect(page.getByText('Your current password is wrong.')).toHaveCount(
    0,
  );
  // The reason the page loads again is because a login that ended shows only then.
  await page.reload();
  await expect(page.getByLabel(/new password/i)).toBeVisible();
  const withNew = await fetch(`${API}/api/users/_login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: user.username,
      password: newPassword,
    }),
  });
  expect(withNew.status).toBe(200);
});

test('avatar upload valid ok; oversized/non-image rejected', async ({
  page,
}) => {
  const user = await makeUser(makeSuffix());
  await enterApp(page, user.token);
  await page
    .getByRole('link', { name: /profile/i })
    .first()
    .click();
  const input = page.getByLabel(/upload avatar/i);
  await input.setInputFiles({
    name: 'avatar.png',
    mimeType: 'image/png',
    buffer: PNG_1PX,
  });
  await expect(page.getByText(/uploading…/i)).toHaveCount(0, {
    timeout: 15_000,
  });
  await page.reload();
  await expect(page.locator('img[alt=""]').first()).toBeVisible({
    timeout: 15_000,
  });
  await input.setInputFiles({
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('hello'),
  });
  await expect(page.getByText(/please choose an image file/i)).toBeVisible({
    timeout: 15_000,
  });
  await input.setInputFiles({
    name: 'big.png',
    mimeType: 'image/png',
    buffer: Buffer.alloc(11 * 1024 * 1024, 1),
  });
  await expect(page.getByText(/image must be 10mb or smaller/i)).toBeVisible({
    timeout: 15_000,
  });
});
