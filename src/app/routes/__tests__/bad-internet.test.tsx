import { act } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, RouteObject, RouterProvider } from 'react-router';

import { AppProvider } from '@/app/provider';
import CheckoutRoute from '@/app/routes/app/store/checkout';
import OrderDetailRoute from '@/app/routes/app/store/order-detail';
import LandingRoute from '@/app/routes/landing';
import ProductDetailRoute from '@/app/routes/product-detail';
import { withPageLoad } from '@/app/with-page-load';
import { DashboardLayout } from '@/components/layouts';
import { ProtectedRoute } from '@/lib/auth';
import { hasSession, markSession } from '@/lib/session';
import { db } from '@/testing/mocks/db';
import { apiUrl } from '@/testing/mocks/handlers/shared';
import { server } from '@/testing/mocks/server';
import {
  renderApp,
  rtlRender,
  screen,
  userEvent,
  waitFor,
} from '@/testing/test-utils';

const goOffline = (isOffline: boolean) => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(!isOffline);
  act(() => {
    window.dispatchEvent(new Event(isOffline ? 'offline' : 'online'));
  });
};

const noAnswer = () => HttpResponse.error();

const openRoutes = (routes: RouteObject[], url: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [url] });
  rtlRender(
    <AppProvider>
      <RouterProvider router={router} />
    </AppProvider>,
  );
  return router;
};

beforeEach(() => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
});
afterEach(() => vi.restoreAllMocks());

test('a bar shows while there is no internet', async () => {
  await renderApp(<LandingRoute />);
  expect(screen.queryByText('No internet connection')).not.toBeInTheDocument();
  goOffline(true);
  expect(screen.getByText('No internet connection')).toBeInTheDocument();
  goOffline(false);
  expect(screen.queryByText('No internet connection')).not.toBeInTheDocument();
});

test('a tap without internet shows a message and is not sent later', async () => {
  const [product] = db.products.values();
  db.products.set(product.id, { ...product, seller_id: 2 });
  await renderApp(<ProductDetailRoute />, {
    path: '/products/:productId',
    url: `/products/${product.id}`,
  });
  let sent = 0;
  server.use(
    http.post(apiUrl('/api/cart/items'), () => {
      sent++;
      return noAnswer();
    }),
  );
  await screen.findAllByRole('button', { name: /add to cart/i });
  goOffline(true);
  await userEvent.click(
    screen.getAllByRole('button', { name: /add to cart/i })[0],
  );
  expect(await screen.findByText(/we cannot reach storee/i)).toBeVisible();
  expect(sent).toBe(1);
  goOffline(false);
  await waitFor(() =>
    expect(
      screen.getAllByRole('button', { name: /add to cart/i })[0],
    ).toBeEnabled(),
  );
  expect(sent).toBe(1);
});

test('a page whose file did not load opens when the internet is back', async () => {
  let isDown = true;
  const load = vi.fn(() =>
    isDown
      ? Promise.reject(new Error('Failed to fetch dynamically imported module'))
      : Promise.resolve({ Component: () => <p>The page</p> }),
  );
  vi.spyOn(window, 'fetch').mockRejectedValue(new Error('offline'));
  openRoutes([withPageLoad({ path: '/', lazy: load })], '/');
  expect(await screen.findByText('We cannot open this page')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
  expect(screen.getByText('We cannot open this page')).toBeVisible();
  isDown = false;
  goOffline(false);
  expect(await screen.findByText('The page')).toBeVisible();
});

test('a server without an answer does not send a user to the login', async () => {
  server.use(http.get(apiUrl('/api/users/_current'), noAnswer));
  openRoutes(
    [
      {
        path: '/app',
        element: (
          <ProtectedRoute>
            <p>My page</p>
          </ProtectedRoute>
        ),
      },
      { path: '/auth/login', element: <p>Login page</p> },
    ],
    '/app',
  );
  const again = await screen.findByRole('button', { name: 'Try again' });
  expect(screen.queryByText('Login page')).not.toBeInTheDocument();
  expect(screen.queryByText('That did not work')).not.toBeInTheDocument();
  expect(hasSession()).toBe(true);
  server.resetHandlers();
  await userEvent.click(again);
  expect(await screen.findByText('My page')).toBeVisible();
});

test('a failed logout does not look like a logout', async () => {
  await renderApp(
    <DashboardLayout>
      <p>My page</p>
    </DashboardLayout>,
  );
  server.use(http.post(apiUrl('/api/users/_logout'), noAnswer));
  const [menu] = await screen.findAllByRole('button', {
    name: 'Open user menu',
  });
  await userEvent.click(menu);
  await userEvent.click(await screen.findByText(/log out/i));
  expect(await screen.findByText(/we cannot reach storee/i)).toBeVisible();
  expect(hasSession()).toBe(true);
});

test('a failed refresh keeps the order on the page', async () => {
  await renderApp(<OrderDetailRoute />, {
    path: '/app/orders/:orderId',
    url: '/app/orders/99',
  });
  expect(await screen.findByText(/status:/i)).toBeInTheDocument();
  const asked = vi.fn(noAnswer);
  server.use(http.get(apiUrl('/api/orders/:id'), asked));
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 2 * 60_000);
  goOffline(true);
  goOffline(false);
  await waitFor(() => expect(asked).toHaveBeenCalled());
  expect(await screen.findByText(/we cannot reach storee/i)).toBeVisible();
  expect(screen.getByText(/status:/i)).toBeInTheDocument();
});

const openCheckout = async () => {
  const router = openRoutes(
    [
      { path: '/app/checkout', element: <CheckoutRoute /> },
      { path: '/app/orders', element: <p>Orders page</p> },
      { path: '/app/cart', element: <p>Cart page</p> },
    ],
    '/app/checkout',
  );
  const pay = (
    await screen.findAllByRole('button', { name: /place order/i })
  )[0];
  await waitFor(() => expect(pay).toBeEnabled(), { timeout: 4000 });
  return { router, pay };
};

test('an order whose answer got lost is shown to the buyer', async () => {
  const { router, pay } = await openCheckout();
  server.use(
    http.post(apiUrl('/api/orders'), () => {
      db.cartItems.clear();
      return noAnswer();
    }),
  );
  await userEvent.click(pay);
  expect(await screen.findByText('Orders page')).toBeVisible();
  expect(router.state.location.search).toBe('?status=pending_payment');
  expect(screen.getByText(/your order arrived/i)).toBeVisible();
  expect(screen.queryByText('That did not work')).not.toBeInTheDocument();
});

test('an order that did not arrive keeps the buyer at the checkout', async () => {
  const { pay } = await openCheckout();
  server.use(http.post(apiUrl('/api/orders'), noAnswer));
  await userEvent.click(pay);
  expect(await screen.findByText(/we cannot reach storee/i)).toBeVisible();
  await waitFor(() => expect(pay).toBeEnabled());
  expect(screen.queryByText('Cart page')).not.toBeInTheDocument();
});

test('without internet the buyer reads that nothing was sent', async () => {
  const { pay } = await openCheckout();
  // The reason the cart fails too is because the old code asked for it and then showed a wrong message.
  server.use(
    http.post(apiUrl('/api/orders'), noAnswer),
    http.get(apiUrl('/api/cart'), noAnswer),
  );
  goOffline(true);
  await userEvent.click(pay);
  expect(await screen.findByText(/we cannot reach storee/i)).toBeVisible();
  await waitFor(() => expect(pay).toBeEnabled());
  expect(screen.queryByText(/we do not know/i)).not.toBeInTheDocument();
});

test('a removed product is not shown as an error', async () => {
  await renderApp(<ProductDetailRoute />, {
    path: '/products/:productId',
    url: '/products/98765',
  });
  expect(
    await screen.findByText('This product is not for sale'),
  ).toBeInTheDocument();
  expect(screen.queryByText('That did not work')).not.toBeInTheDocument();
});
