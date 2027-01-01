import { expect, test } from '@playwright/test';

import {
  loginUI,
  makeSuffix,
  makeUser,
  PASSWORD,
  resetLink,
  openEmailLink,
} from './helpers';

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
  await expect(page.getByText(/password is wrong/i).first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(page).toHaveURL(/\/auth\/login/);
  await expect
    .poll(async () =>
      (await page.context().cookies()).some((c) => c.name === 'access_token'),
    )
    .toBe(false);
});

test('a blocked login says how long to wait', async ({ page }) => {
  // The reason the answer is made here is because the test shop has no request limits.
  await page.route('**/api/users/_login', (route) =>
    route.fulfill({
      status: 429,
      headers: {
        'Access-Control-Allow-Origin': new URL(page.url()).origin,
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Expose-Headers': 'X-Trace-Id, Retry-After',
        'Retry-After': '240',
      },
      json: { error_message: 'too many login attempts, try again later' },
    }),
  );
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: /^log in$/i })
    .click();
  await page.getByLabel(/username/i).fill('rizky_pratama');
  await page.getByLabel(/^password/i).fill(PASSWORD);
  await page.getByRole('button', { name: /^log in$/i }).click();
  await expect(
    page.getByText('Too many tries. Try again in 4 minutes.'),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/auth\/login/);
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
  await expect(page.getByText(/cannot be used|already/i).first()).toBeVisible({
    timeout: 15_000,
  });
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
  // The reason a second tab is opened is because a buyer who closes the tab must still be logged in later.
  const tab = await page.context().newPage();
  await tab.goto('/');
  await expect(
    tab.getByRole('link', { name: /notifications/i }).first(),
  ).toBeVisible();
  await tab.close();
  await page.locator('header').getByRole('button').last().click();
  await page.getByRole('menuitem', { name: /log out/i }).click();
  await expect(page).toHaveURL(/\/auth\/login/, { timeout: 15_000 });
  await expect
    .poll(async () =>
      (await page.context().cookies()).some((c) => c.name === 'access_token'),
    )
    .toBe(false);
});

test('a forgotten password can be changed with the emailed link', async ({
  page,
}) => {
  const user = await makeUser(makeSuffix());
  const newPassword = 'Another-Password-123';
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: /^log in$/i })
    .click();
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await page.getByLabel(/email address/i).fill(user.email);
  await page.getByRole('button', { name: 'Send the link' }).click();
  await expect(page.getByRole('status')).toContainText(user.email);

  const link = await resetLink(user.email);
  const save = async () => {
    await openEmailLink(page, link);
    await page.getByLabel(/^New password/).fill(newPassword);
    await page.getByLabel('Repeat the new password').fill(newPassword);
    await page.getByRole('button', { name: 'Save password' }).click();
  };
  await save();
  await expect(page).toHaveURL(/\/auth\/login/);
  await loginUI(page, { username: user.username, password: newPassword });
  await expect(page).toHaveURL(/\/app/);

  await save();
  await expect(page.getByText(/expired or was used/)).toBeVisible();
});
