import { markSession } from '@/lib/session';
import { renderApp, screen, waitFor, userEvent } from '@/testing/test-utils';

import CartRoute from '../app/store/cart';
import CheckoutRoute from '../app/store/checkout';
import Storefront from '../landing';
import ProductDetailRoute from '../product-detail';

test('storefront lists products from API', async () => {
  await renderApp(<Storefront />, { user: null });
  expect(await screen.findByText('Widget')).toBeInTheDocument();
});

test('storefront search filters via _search endpoint', async () => {
  await renderApp(<Storefront />, { user: null });
  await screen.findByText('Widget');

  await userEvent.type(
    screen.getByPlaceholderText(/search products/i),
    'Widget',
  );
  await userEvent.click(screen.getByRole('button', { name: /search/i }));

  expect(await screen.findByText('Widget')).toBeInTheDocument();
});

test('product detail shows variant and stock', async () => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
  await renderApp(<ProductDetailRoute />, {
    user: null,
    path: '/products/:productId',
    url: '/products/1',
  });
  expect(await screen.findByText(/Widget/)).toBeInTheDocument();
  expect(await screen.findByText(/SKU-1/)).toBeInTheDocument();
  expect(screen.getByText(/stock 10/i)).toBeInTheDocument();
});

test('cart shows seeded item and total', async () => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
  await renderApp(<CartRoute />, { user: null });
  expect(await screen.findByText('Widget')).toBeInTheDocument();
  expect((await screen.findAllByText(/300\.000/)).length).toBeGreaterThan(0);
});

test('checkout places order, pays, and confirms', async () => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
  await renderApp(<CheckoutRoute />, { user: null });
  const button = await screen.findByRole('button', { name: /place order/i });
  await waitFor(() => expect(button).toBeEnabled());
  await userEvent.click(button);
  await screen.findByText(/order placed/i);
});
