import { markSession } from '@/lib/session';
import { db } from '@/testing/mocks/db';
import { server } from '@/testing/mocks/server';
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

test('a price that changed during the checkout is shown before the buyer pays', async () => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
  db.products.set(1, { ...db.products.get(1)!, seller_id: 2 });
  await renderApp(<CheckoutRoute />, { user: null });
  const button = await screen.findByRole('button', { name: /place order/i });
  await waitFor(() => expect(button).toBeEnabled());
  const orders = db.orders.size;
  const { variant_id } = db.cartItems.get(1)!;
  const variant = db.variants.get(variant_id)!;
  db.variants.set(variant_id, { ...variant, price: variant.price + 1000 });

  await userEvent.click(button);
  expect(await screen.findByText(/the price changed/i)).toBeInTheDocument();
  expect(db.orders.size).toBe(orders);
  await waitFor(() => expect(button).toBeEnabled());
  await userEvent.click(button);
  await screen.findByText(/order placed/i);
  expect(db.orders.size).toBe(orders + 1);
});

test('a sold-out item is not counted, and too many items say how many are left', async () => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
  const item = db.cartItems.get(1)!;
  const variant = db.variants.get(item.variant_id)!;
  // The reason each row has its own variant is because the mock reads the stock and the price from there.
  for (const [id, quantity, stock] of [
    [1, 1, 0],
    [2, 5, 3],
    [3, 1, 3],
  ]) {
    const variant_id = 9000 + id;
    db.variants.set(variant_id, {
      ...variant,
      id: variant_id,
      stock,
      price: 7000,
    });
    db.cartItems.set(id, { ...item, id, quantity, variant_id });
  }
  await renderApp(<CartRoute />, { user: null });

  expect(await screen.findByText('Sold out')).toBeInTheDocument();
  expect(await screen.findByText(/only 3 left/i)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Checkout (1)' })).toHaveAttribute(
    'href',
    '/app/checkout?items=3',
  );
  await waitFor(() =>
    expect(screen.getByText(/^total:/i)).toHaveTextContent(/Rp\s?7\.000$/),
  );
  expect(screen.getAllByRole('button', { name: 'One more' })[0]).toBeDisabled();
});

test.each([
  ['/?min_price=500&max_price=100', 'min_price=100', 'max_price=500'],
  ['/?min_price=abc&max_price=100&category_id=x', '', 'max_price=100'],
])('the link %s gives a search that works', async (url, low, high) => {
  const calls: string[] = [];
  const note = ({ request }: { request: Request }) =>
    void calls.push(request.url);
  server.events.on('request:start', note);
  await renderApp(<Storefront />, { user: null, url });
  await waitFor(() => expect(calls.join(' ')).toContain(high));
  const search = calls.find((call) => call.includes(high))!;
  expect(search).toContain(low || high);
  expect(search.includes('min_price')).toBe(!!low);
  expect(calls.join(' ')).not.toContain('NaN');
  server.events.removeListener('request:start', note);
});

test('a search word that is too long gives one message', async () => {
  await renderApp(<Storefront />, {
    user: null,
    url: `/?q=${'a'.repeat(300)}`,
  });
  expect(await screen.findByText(/search is too long/i)).toBeInTheDocument();
  expect(screen.queryByText('No products found')).not.toBeInTheDocument();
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
