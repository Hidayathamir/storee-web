import { QueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router';

import { createAppRouter } from '@/app/router';
import ChatThreadRoute from '@/app/routes/app/account/chat-thread';
import WishlistRoute from '@/app/routes/app/account/wishlist';
import CartRoute from '@/app/routes/app/store/cart';
import CheckoutRoute from '@/app/routes/app/store/checkout';
import OrderDetailRoute from '@/app/routes/app/store/order-detail';
import ProductDetailRoute from '@/app/routes/product-detail';
import ShopRoute from '@/app/routes/shop';
import { AdminRoute } from '@/components/layouts/admin-route';
import { DashboardLayout } from '@/components/layouts/dashboard-layout';
import { useNotifications } from '@/components/ui/notifications';
import { paths } from '@/config/paths';
import { markSession } from '@/lib/session';
import { db } from '@/testing/mocks/db';
import { server } from '@/testing/mocks/server';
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
  expect(screen.getByText(/choose what you want to buy/i)).toBeInTheDocument();
  expect(
    screen.queryByRole('link', { name: /checkout/i }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /remove/i })).toBeEnabled();
});

test.each(['no longer for sale', 'sold out'])(
  'an item that is %s blocks an order, with one message',
  async (why) => {
    const item = db.cartItems.get(1)!;
    if (why === 'sold out')
      db.variants.set(item.variant_id, {
        ...db.variants.get(item.variant_id)!,
        stock: 0,
      });
    else db.cartItems.set(1, { ...item, unavailable: true, product_name: '' });
    const calls: string[] = [];
    const note = ({ request }: { request: Request }) =>
      void calls.push(request.url);
    server.events.on('request:start', note);
    await renderApp(<CheckoutRoute />);

    expect(
      await screen.findByRole('link', {
        name: /sold out or no longer for sale/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /place order/i })).toBeDisabled();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(calls.join(' ')).not.toContain('/api/cart/preview');
    server.events.removeListener('request:start', note);
  },
);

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
  await openOrder();

  expect(
    await screen.findByRole('link', { name: /order #100/i }),
  ).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /cancel order/i }));
  expect(screen.getByText(/2 orders/)).toBeInTheDocument();
  expect(db.orders.get(99)!.status).toBe('pending_payment');
  await userEvent.click(screen.getByRole('button', { name: /yes, cancel/i }));
  await waitFor(() => expect(db.orders.get(100)!.status).toBe('cancelled'));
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

test.each([
  ['an order', <OrderDetailRoute key="o" />, '/app/orders/:orderId'],
  ['a shop', <ShopRoute key="s" />, '/shops/:sellerId'],
  ['a product', <ProductDetailRoute key="p" />, '/products/:productId'],
  ['a chat', <ChatThreadRoute key="c" />, '/app/chats/:userId'],
])('a wrong link to %s says so, once', async (_name, page, path) => {
  for (const id of ['999999', 'abc', '1.5', '0']) {
    useNotifications.setState({ notifications: [] });
    const calls: string[] = [];
    const note = ({ request }: { request: Request }) =>
      void calls.push(request.url);
    server.events.on('request:start', note);
    const { unmount } = await renderApp(page, {
      path,
      url: path.replace(/:.*/, id),
    });
    expect(
      await screen.findByText(
        /we cannot find this|this product is not for sale/i,
      ),
    ).toBeVisible();
    expect(screen.queryByText(/try again/i)).not.toBeInTheDocument();
    expect(useNotifications.getState().notifications).toEqual([]);
    expect(calls.join(' ')).not.toMatch(/NaN|1\.5|\/0\b/);
    server.events.removeListener('request:start', note);
    unmount();
  }
});

test.each([true, false])('admin pages for an admin: %s', async (isAdmin) => {
  db.users.set(1, { ...db.users.get(1)!, is_admin: isAdmin });
  const routes = createAppRouter(new QueryClient()).routes;
  const guarded: string[] = [];
  const walk = (list: typeof routes, isInside: boolean) => {
    for (const route of list) {
      const inside =
        isInside ||
        (route as { element?: { type?: unknown } }).element?.type ===
          AdminRoute;
      if (inside && route.path) guarded.push(route.path);
      if (route.children) walk(route.children, inside);
    }
  };
  walk(routes, false);
  expect(guarded.sort()).toEqual(
    Object.entries(paths.app)
      .filter(
        ([name]) => name.startsWith('admin') || name === 'sellerCategories',
      )
      .map(([, page]) => page.path)
      .sort(),
  );
  await renderApp(<AdminRoute />);
  await waitFor(() =>
    expect(screen.queryAllByText(/only an admin can open/i)).toHaveLength(
      isAdmin ? 0 : 1,
    ),
  );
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
