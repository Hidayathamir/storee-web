import { expect, test } from '@playwright/test';

import { loginUI, makeSuffix, makeUser, PASSWORD } from './helpers';

// The reason this spec drives auth through the real UI is because it verifies user-visible login, register, session, and logout behaviour against the live backend (npm run test:e2e:live).

test('login with valid credentials lands in app', async ({ page }) => {
  const user = await makeUser(makeSuffix());
  await loginUI(page, { username: user.username, password: PASSWORD });
  await expect(page).toHaveURL(/\/app/);
  await expect(
    page.getByRole('link', { name: /notifications/i }).first(),
  ).toBeVisible();
});

test('login with wrong password shows error and stays', async ({ page }) => {
  const user = await makeUser(makeSuffix());
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: /^log in$/i })
    .click();
  await page.getByLabel(/username/i).fill(user.username);
  await page.getByLabel(/^password/i).fill('WrongPassword123!');
  await page.getByRole('button', { name: /^log in$/i }).click();
  await expect(
    page.getByText(/invalid|incorrect|failed|error/i).first(),
  ).toBeVisible({ timeout: 15_000 });
  await expect(page).toHaveURL(/\/auth\/login/);
  await expect
    .poll(async () =>
      (await page.context().cookies()).some((c) => c.name === 'access_token'),
    )
    .toBe(false);
});

test('login with empty fields shows validation error', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: /^log in$/i })
    .click();
  await page.getByRole('button', { name: /^log in$/i }).click();
  await expect(page.getByText(/^required$/i).first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(page).toHaveURL(/\/auth\/login/);
});

test('register with duplicate email shows error', async ({ page }) => {
  const suffix = makeSuffix();
  const existing = await makeUser(suffix);
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: /^log in$/i })
    .click();
  await page.getByRole('link', { name: /^register$/i }).click();
  await page.getByLabel(/full name/i).fill('Duplicate Tester');
  await page.getByLabel(/^username$/i).fill(`dup${suffix}`);
  await page.getByLabel(/email/i).fill(existing.email);
  await page.getByLabel(/password/i).fill(PASSWORD);
  await page.getByRole('button', { name: /^register$/i }).click();
  await expect(
    page.getByText(/already|exists|duplicate|invalid|failed|error/i).first(),
  ).toBeVisible({ timeout: 15_000 });
  await expect(page).toHaveURL(/\/auth\/register/);
  await expect
    .poll(async () =>
      (await page.context().cookies()).some((c) => c.name === 'access_token'),
    )
    .toBe(false);
});

test('session persists after reload; logout returns to login', async ({
  page,
}) => {
  const user = await makeUser(makeSuffix());
  await loginUI(page, { username: user.username, password: PASSWORD });
  await page.reload();
  await expect(
    page.getByRole('link', { name: /notifications/i }).first(),
  ).toBeVisible({ timeout: 15_000 });
  await page.locator('header').getByRole('button').last().click();
  await page.getByRole('menuitem', { name: /sign out/i }).click();
  await expect(page).toHaveURL(/\/auth\/login/, { timeout: 15_000 });
  await expect
    .poll(async () =>
      (await page.context().cookies()).some((c) => c.name === 'access_token'),
    )
    .toBe(false);
});
