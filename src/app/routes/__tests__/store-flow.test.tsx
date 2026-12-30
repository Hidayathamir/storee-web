import { markSession } from '@/lib/session';
import { db } from '@/testing/mocks/db';
import {
  renderApp,
  screen,
  waitFor,
  userEvent,
  within,
} from '@/testing/test-utils';

import CartRoute from '../app/store/cart';
import CheckoutRoute from '../app/store/checkout';
import Storefront from '../landing';
import ProductDetailRoute from '../product-detail';

test('storefront lists products from API', async () => {
  await renderApp(<Storefront />, { user: null });
  const list = within(await screen.findByRole('main'));
  expect(
    (await list.findAllByText('Keyboard Mekanik RGB 75%')).length,
  ).toBeGreaterThan(0);
});

test('storefront search filters via _search endpoint', async () => {
  await renderApp(<Storefront />, { user: null });
  await screen.findAllByText('Keyboard Mekanik RGB 75%');

  await userEvent.type(
    screen.getByPlaceholderText(/search products/i),
    'Keyboard Mekanik RGB 75%',
  );
  await userEvent.click(screen.getByRole('button', { name: /search/i }));

  expect(
    await screen.findByRole('heading', { name: /results for/i }),
  ).toBeInTheDocument();
  expect(
    await screen.findByRole('link', { name: /Keyboard Mekanik RGB 75%/ }),
  ).toBeInTheDocument();
});

test('the home page of a small shop shows only the flash sale above the list', async () => {
  await renderApp(<Storefront />, { user: null });
  const row = await screen.findByRole('region', { name: 'Flash sale' });
  expect(within(row).getByText('Keyboard Mekanik RGB 75%')).toBeInTheDocument();
  await waitFor(() =>
    expect(screen.getAllByText('Keyboard Mekanik RGB 75%')).toHaveLength(2),
  );
  expect(
    screen.queryByRole('region', { name: 'Best sellers' }),
  ).not.toBeInTheDocument();
  expect(
    await screen.findByRole('region', { name: 'Categories' }),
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
  expect(screen.getByRole('group', { name: 'Variant' })).toBeInTheDocument();
  expect(screen.queryByText(/KB-RGB75-BLK/)).not.toBeInTheDocument();
  expect(screen.getByText('25 in stock')).toBeInTheDocument();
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

test('only one price filter is selected', async () => {
  await renderApp(<Storefront />, { user: null });
  const prices = await screen.findByRole('group', {
    name: 'Filter by price range',
  });
  const selected = () =>
    within(prices)
      .getAllByRole('button', { pressed: true })
      .map((button) => button.textContent);
  expect(selected()).toEqual(['Any price']);
  await userEvent.click(
    within(prices).getByRole('button', { name: /< Rp100rb/ }),
  );
  expect(selected()).toHaveLength(1);
  expect(selected()[0]).toMatch(/< Rp100rb/);
});
