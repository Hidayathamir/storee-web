import CartRoute from '@/app/routes/app/store/cart';
import CheckoutRoute from '@/app/routes/app/store/checkout';
import { DashboardLayout } from '@/components/layouts/dashboard-layout';
import { markSession } from '@/lib/session';
import { db } from '@/testing/mocks/db';
import { renderApp, screen } from '@/testing/test-utils';

beforeEach(() => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
});

test('an unavailable cart item blocks checkout and can be removed', async () => {
  const item = db.cartItems.get(1)!;
  db.cartItems.set(1, { ...item, unavailable: true, product_name: '' });
  await renderApp(<CartRoute />);

  expect(await screen.findByText(/no longer available/i)).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent(/remove unavailable/i);
  expect(
    screen.queryByRole('button', { name: /checkout/i }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /remove/i })).toBeEnabled();
});

test('an unavailable item blocks an order on the checkout page', async () => {
  const item = db.cartItems.get(1)!;
  db.cartItems.set(1, { ...item, unavailable: true, product_name: '' });
  await renderApp(<CheckoutRoute />);

  expect(
    await screen.findByRole('link', { name: /remove unavailable/i }),
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /place order/i })).toBeDisabled();
});

test.each([
  [false, false],
  [true, true],
])('admin %s sees the categories menu: %s', async (isAdmin, visible) => {
  const user = db.users.get(1)!;
  db.users.set(1, { ...user, is_admin: isAdmin });
  await renderApp(<DashboardLayout>content</DashboardLayout>);

  expect(
    (await screen.findAllByRole('link', { name: /vouchers/i })).length,
  ).toBeGreaterThan(0);
  expect(
    screen.queryAllByRole('link', { name: /^categories$/i }).length > 0,
  ).toBe(visible);
});
