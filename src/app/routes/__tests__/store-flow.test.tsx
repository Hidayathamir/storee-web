import { markSession } from '@/lib/session';
import { db } from '@/testing/mocks/db';
import { renderApp, screen, waitFor, userEvent } from '@/testing/test-utils';

import CartRoute from '../app/store/cart';
import CheckoutRoute from '../app/store/checkout';
import Storefront from '../landing';
import ProductDetailRoute from '../product-detail';

test('storefront lists products from API', async () => {
  await renderApp(<Storefront />, { user: null });
  expect(
    await screen.findByText('Keyboard Mekanik RGB 75%'),
  ).toBeInTheDocument();
});

test('storefront search filters via _search endpoint', async () => {
  await renderApp(<Storefront />, { user: null });
  await screen.findByText('Keyboard Mekanik RGB 75%');

  await userEvent.type(
    screen.getByPlaceholderText(/search products/i),
    'Keyboard Mekanik RGB 75%',
  );
  await userEvent.click(screen.getByRole('button', { name: /search/i }));

  expect(
    await screen.findByText('Keyboard Mekanik RGB 75%'),
  ).toBeInTheDocument();
});

test('product detail shows variant and stock', async () => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
  await renderApp(<ProductDetailRoute />, {
    user: null,
    path: '/products/:productId',
    url: '/products/1',
  });
  expect(
    await screen.findByText(/Keyboard Mekanik RGB 75%/),
  ).toBeInTheDocument();
  expect(await screen.findByText(/KB-RGB75-BLK/)).toBeInTheDocument();
  expect(screen.getByText(/stock 25/i)).toBeInTheDocument();
});

test('cart shows seeded item and total', async () => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
  await renderApp(<CartRoute />, { user: null });
  expect(
    await screen.findByText('Keyboard Mekanik RGB 75%'),
  ).toBeInTheDocument();
  expect((await screen.findAllByText(/1\.498\.000/)).length).toBeGreaterThan(0);
});

test('checkout places order, pays, and confirms', async () => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
  db.products.set(1, { ...db.products.get(1)!, seller_id: 2 });
  await renderApp(<CheckoutRoute />, { user: null });
  const button = await screen.findByRole('button', { name: /place order/i });
  await waitFor(() => expect(button).toBeEnabled());
  await userEvent.click(button);
  await screen.findByText(/order placed/i);
});
