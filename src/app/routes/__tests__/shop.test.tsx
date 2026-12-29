import ProductDetailRoute from '@/app/routes/product-detail';
import ShopRoute from '@/app/routes/shop';
import { markSession } from '@/lib/session';
import { db } from '@/testing/mocks/db';
import { renderApp, screen, userEvent, within } from '@/testing/test-utils';

const shop = { path: '/shops/:sellerId', url: '/shops/2' };
const now = '2026-03-01T00:00:00Z';

const logIn = () => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
};
const addProduct = (id: number, name: string, change = {}) =>
  db.products.set(id, {
    ...db.products.get(1)!,
    id,
    name,
    seller_id: 2,
    seller: { id: 2, username: 'toko', name: 'Toko Dua', avatar_url: '' },
    ...change,
  });
const number = (label: string) =>
  screen.getByText(label, { selector: 'dt' }).nextElementSibling;

beforeEach(() => {
  db.users.set(2, {
    ...db.users.get(1)!,
    id: 2,
    username: 'toko',
    name: 'Toko Dua',
    bio: 'We sell lamps.',
    created_at: now,
  });
  addProduct(21, 'Red lamp');
  addProduct(22, 'Blue mug');
  addProduct(23, 'Secret draft', { status: 'draft' });
  db.reviews.set(1, {
    ...{ id: 1, product_id: 21, user_id: 1, rating: 4, review_text: 'ok' },
    created_at: now,
    updated_at: now,
  });
});

test('a guest sees the shop and only its active products', async () => {
  await renderApp(<ShopRoute />, { ...shop, user: null });
  expect(
    await screen.findByRole('heading', { name: 'Toko Dua' }),
  ).toBeInTheDocument();
  expect(screen.getByText('We sell lamps.')).toBeInTheDocument();
  expect(number('Products')).toHaveTextContent('2');
  expect(number('Followers')).toHaveTextContent('0');
  expect(number('Rating')).toHaveTextContent('4.0 (1)');
  expect(screen.getByText(/joined .*2026/i)).toBeInTheDocument();
  expect(await screen.findByText('Red lamp')).toBeInTheDocument();
  expect(screen.getByText('Blue mug')).toBeInTheDocument();
  expect(screen.queryByText('Secret draft')).not.toBeInTheDocument();
  expect(screen.queryByText(db.products.get(1)!.name)).not.toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'Log in to follow' }),
  ).toHaveAttribute(
    'href',
    expect.stringContaining(encodeURIComponent('/shops/2')),
  );

  await userEvent.type(screen.getByLabelText('Search in this shop'), 'mug');
  await userEvent.click(screen.getByRole('button', { name: 'Search shop' }));
  expect(await screen.findByText('Blue mug')).toBeInTheDocument();
  expect(screen.queryByText('Red lamp')).not.toBeInTheDocument();
});

test('a user follows and unfollows the shop', async () => {
  logIn();
  await renderApp(<ShopRoute />, shop);
  await userEvent.click(await screen.findByRole('button', { name: 'Follow' }));
  const unfollow = await screen.findByRole('button', { name: 'Unfollow' });
  expect(db.follows.has('1-2')).toBe(true);
  await vi.waitFor(() => expect(number('Followers')).toHaveTextContent('1'));
  await userEvent.click(unfollow);
  expect(
    await screen.findByRole('button', { name: 'Follow' }),
  ).toBeInTheDocument();
  await vi.waitFor(() => expect(number('Followers')).toHaveTextContent('0'));
  expect(screen.getByRole('link', { name: 'Chat' })).toHaveAttribute(
    'href',
    '/app/chats/2',
  );
});

test('the owner sees the shop as a buyer does, with a link to manage it', async () => {
  logIn();
  addProduct(24, 'My lamp', { seller_id: 1 });
  db.products.set(1, { ...db.products.get(1)!, status: 'draft' });
  await renderApp(<ShopRoute />, { ...shop, url: '/shops/1' });
  expect(
    await screen.findByRole('link', { name: 'Manage products' }),
  ).toBeInTheDocument();
  expect(await screen.findByText('My lamp')).toBeInTheDocument();
  expect(screen.queryByText(db.products.get(1)!.name)).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Follow' }),
  ).not.toBeInTheDocument();
});

test('a banned shop is closed', async () => {
  db.users.set(2, { ...db.users.get(2)!, banned_at: now, ban_reason: 'x' });
  await renderApp(<ShopRoute />, { ...shop, user: null });
  expect(await screen.findByText('This shop is closed.')).toBeInTheDocument();
  expect(screen.queryByText('We sell lamps.')).not.toBeInTheDocument();
  expect(screen.queryByText('Red lamp')).not.toBeInTheDocument();
});

test('the product page links to the shop', async () => {
  await renderApp(<ProductDetailRoute />, {
    path: '/products/:productId',
    url: '/products/21',
    user: null,
  });
  const main = await screen.findByRole('main');
  expect(
    await within(main).findByRole('link', { name: 'Toko Dua' }),
  ).toHaveAttribute('href', '/shops/2');
});
