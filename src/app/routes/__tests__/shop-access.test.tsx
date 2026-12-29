import { useLocation } from 'react-router';

import WishlistRoute from '@/app/routes/app/account/wishlist';
import CartRoute from '@/app/routes/app/store/cart';
import CheckoutRoute from '@/app/routes/app/store/checkout';
import OrderDetailRoute from '@/app/routes/app/store/order-detail';
import ProductDetailRoute from '@/app/routes/product-detail';
import { DashboardLayout } from '@/components/layouts/dashboard-layout';
import { markSession } from '@/lib/session';
import { db } from '@/testing/mocks/db';
import { renderApp, screen, userEvent, waitFor } from '@/testing/test-utils';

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

const openOrder = () =>
  renderApp(<OrderDetailRoute />, {
    path: '/app/orders/:orderId',
    url: '/app/orders/99',
  });

test('the buyer sees which orders one payment covers', async () => {
  const order = db.orders.get(99)!;
  const checkout = { id: 7, total: 2000000, order_ids: [99, 100] };
  db.orders.set(99, { ...order, checkout });
  db.orders.set(100, { ...order, id: 100, checkout });
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  await openOrder();

  expect(
    await screen.findByRole('link', { name: /order #100/i }),
  ).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /cancel order/i }));
  expect(confirm).toHaveBeenCalledWith(expect.stringMatching(/2 orders/));
  expect(db.orders.get(99)!.status).toBe('pending_payment');

  confirm.mockReturnValue(true);
  await userEvent.click(screen.getByRole('button', { name: /cancel order/i }));
  await waitFor(() => expect(db.orders.get(100)!.status).toBe('cancelled'));
  confirm.mockRestore();
});

test('a seller gets the address and the ship form, not the buyer buttons', async () => {
  const order = db.orders.get(99)!;
  db.orders.set(99, {
    ...order,
    user_id: 2,
    status: 'paid',
    delivery_address: db.addresses.get(1)!,
  });
  await openOrder();

  expect(
    await screen.findByRole('button', { name: /ship order/i }),
  ).toBeInTheDocument();
  expect(screen.getByText(/deliver to/i)).toBeInTheDocument();
  expect(screen.queryByText(/waiting for the seller/i)).not.toBeInTheDocument();
  expect(screen.queryByText(/paid together/i)).not.toBeInTheDocument();
});

test('a failed cancel shows the new state of the order', async () => {
  await openOrder();
  const button = await screen.findByRole('button', { name: /cancel order/i });
  db.orders.get(99)!.status = 'paid';
  await userEvent.click(button);
  await waitFor(() =>
    expect(
      screen.queryByRole('button', { name: /cancel order/i }),
    ).not.toBeInTheDocument(),
  );
});

test.each([
  ['their own product', 1, false],
  ['a product of another shop', 2, true],
])('a user looking at %s', async (_name, sellerId, canBuy) => {
  db.products.set(1, { ...db.products.get(1)!, seller_id: sellerId });
  await renderApp(<ProductDetailRoute />, {
    path: '/products/:productId',
    url: '/products/1',
  });
  expect(
    await screen.findByRole('button', { name: /wishlist/i }),
  ).toBeInTheDocument();
  expect(
    screen.queryAllByRole('button', { name: /add to cart/i }),
  ).toHaveLength(canBuy ? 1 : 0);
  expect(screen.queryAllByText(/this is your product/i)).toHaveLength(
    canBuy ? 0 : 1,
  );
});

test('a refused order leads back to the cart', async () => {
  const Path = () => <output>{useLocation().pathname}</output>;
  await renderApp(
    <>
      <Path />
      <CheckoutRoute />
    </>,
  );
  const button = await screen.findByRole('button', { name: /place order/i });
  await waitFor(() => expect(button).toBeEnabled());
  await userEvent.click(button);
  expect(
    await screen.findByText(/cannot buy your own product: Keyboard/i),
  ).toBeInTheDocument();
  expect(await screen.findByText('/app/cart')).toBeInTheDocument();
});

test.each([
  ['their own product', 1, 0],
  ['a product of another shop', 2, 1],
])('a wishlist with %s', async (_name, sellerId, buttons) => {
  const product = { ...db.products.get(1)!, seller_id: sellerId };
  db.products.set(1, product);
  db.wishlist.set(1, {
    id: 1,
    user_id: 1,
    product_id: 1,
    product,
    created_at: '2026-01-01T00:00:00Z',
  } as never);
  await renderApp(<WishlistRoute />);
  expect(await screen.findByText(product.name)).toBeInTheDocument();
  expect(
    screen.queryAllByRole('button', { name: /add to cart/i }),
  ).toHaveLength(buttons);
});
