import { http } from 'msw';
import { useLocation } from 'react-router';

import AccountHomeRoute from '@/app/routes/app/account/home';
import ProfileRoute from '@/app/routes/app/account/profile';
import SellerProductsRoute from '@/app/routes/app/seller/products';
import CartRoute from '@/app/routes/app/store/cart';
import CheckoutRoute from '@/app/routes/app/store/checkout';
import OrderDetailRoute from '@/app/routes/app/store/order-detail';
import OrdersRoute from '@/app/routes/app/store/orders';
import ProductDetailRoute from '@/app/routes/product-detail';
import { addCartItem } from '@/features/cart/api/cart';
import { markSession } from '@/lib/session';
import { db } from '@/testing/mocks/db';
import { apiUrl, envelope } from '@/testing/mocks/handlers/shared';
import { server } from '@/testing/mocks/server';
import { renderApp, screen, userEvent, waitFor } from '@/testing/test-utils';
import { savePendingCart } from '@/utils/pending-cart';

vi.mock('@/utils/shrink-photo', () => ({
  shrinkPhoto: (file: File) => Promise.resolve(file),
}));

const signIn = () => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
};

const Address = () => <p data-testid="address">{useLocation().search}</p>;

test('the choice of a guest goes into the cart after the login, one time', async () => {
  signIn();
  db.cartItems.clear();
  const [product] = db.products.values();
  db.products.set(product.id, { ...product, seller_id: 2 });
  const variant = product.variants![0];
  savePendingCart({
    product_id: product.id,
    variant_id: variant.id,
    quantity: 2,
    buy_now: false,
  });
  await renderApp(
    <>
      <ProductDetailRoute />
      <Address />
    </>,
    {
      path: '/products/:productId',
      url: `/products/${product.id}?resume=1`,
    },
  );

  expect(await screen.findByText('Added to cart')).toBeInTheDocument();
  expect([...db.cartItems.values()].map((i) => i.quantity)).toEqual([2]);
  await waitFor(() =>
    expect(screen.getByTestId('address')).toHaveTextContent(/^$/),
  );
  expect(sessionStorage.getItem('storee_pending_cart')).toBeNull();
});

test('"Buy now" buys the number on the page, also when it is in the cart', async () => {
  signIn();
  db.cartItems.clear();
  const [product] = db.products.values();
  db.products.set(product.id, { ...product, seller_id: 2 });
  const variant = product.variants![0];
  await addCartItem({ variant_id: variant.id, quantity: 3 });
  savePendingCart({
    product_id: product.id,
    variant_id: variant.id,
    quantity: 2,
    buy_now: true,
  });
  await renderApp(<ProductDetailRoute />, {
    path: '/products/:productId',
    url: `/products/${product.id}?resume=1`,
  });
  await waitFor(() =>
    expect([...db.cartItems.values()].map((i) => i.quantity)).toEqual([2]),
  );
});

test('a buyer picks a voucher from the list and can remove it', async () => {
  signIn();
  await renderApp(<CheckoutRoute />);
  const list = await screen.findByRole('list', { name: /your vouchers/i });
  const [first] = list.querySelectorAll('button:enabled');
  await userEvent.click(first);
  expect(first).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByLabelText(/^voucher code/i)).not.toHaveValue('');
  expect(await screen.findByText(/you save/i)).toBeInTheDocument();
  await userEvent.click(first);
  expect(screen.getByLabelText(/^voucher code/i)).toHaveValue('');
});

test('a buyer cancels a paid order and gets a refund', async () => {
  signIn();
  db.orders.set(99, { ...db.orders.get(99)!, status: 'paid' });
  await renderApp(<OrderDetailRoute />, {
    path: '/app/orders/:orderId',
    url: '/app/orders/99',
  });
  await userEvent.click(
    await screen.findByRole('button', { name: /cancel order/i }),
  );
  expect(screen.getByText(/you get .* back/i)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /yes, cancel/i }));
  expect(
    await screen.findByText(/the order was cancelled before/i),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: /buy again/i }),
  ).toBeInTheDocument();
});

test('a user without a product finds how to sell', async () => {
  signIn();
  db.users.set(1, { ...db.users.get(1)!, is_seller: false, is_admin: false });
  await renderApp(<AccountHomeRoute />);
  expect(
    await screen.findByRole('link', { name: /start selling/i }),
  ).toHaveAttribute('href', '/app/seller/products');
});

test('a new product gets its price and stock in one form', async () => {
  signIn();
  await renderApp(<SellerProductsRoute />);
  await screen.findByRole('option', { name: 'Elektronik' });
  await userEvent.type(screen.getByLabelText(/^name$/i), 'Lampu Meja');
  await userEvent.type(screen.getByLabelText('Price (Rp)'), '45000');
  await userEvent.type(screen.getByLabelText('Stock'), '7');
  await userEvent.selectOptions(
    screen.getByLabelText('Category'),
    screen.getAllByRole('option', { name: 'Elektronik' })[0],
  );
  await userEvent.click(screen.getByRole('button', { name: /^create$/i }));

  expect(
    await screen.findByText(/your product is for sale/i),
  ).toBeInTheDocument();
  const product = [...db.products.values()].find(
    (p) => p.name === 'Lampu Meja',
  )!;
  expect(product.status).toBe('active');
  const variant = [...db.variants.values()].find(
    (v) => v.product_id === product.id,
  );
  await waitFor(() =>
    expect(variant).toMatchObject({ price: 45000, stock: 7 }),
  );
});

test('a buyer asks for a return with a photo', async () => {
  signIn();
  db.orders.set(99, { ...db.orders.get(99)!, status: 'shipped' });
  // The reason the test has its own upload is because the test browser cannot read a file from a form.
  server.use(
    http.post(apiUrl('/api/orders/99/return/photos'), () => {
      db.orders.get(99)!.return_request!.photo_ids = [5];
      return envelope({ id: 5 });
    }),
  );
  await renderApp(<OrderDetailRoute />, {
    path: '/app/orders/:orderId',
    url: '/app/orders/99',
  });
  await userEvent.click(
    await screen.findByRole('button', { name: /return and refund/i }),
  );
  await userEvent.selectOptions(screen.getByLabelText('Reason'), 'damaged');
  await userEvent.upload(
    screen.getByLabelText(/photos of the problem/i),
    new File(['photo'], 'broken.jpg', { type: 'image/jpeg' }),
  );
  await userEvent.click(screen.getByRole('button', { name: /send request/i }));
  expect(await screen.findByText('Return request')).toBeInTheDocument();
  expect(screen.getByAltText('Return, 1 of 1')).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: /add photo/i }),
  ).toBeInTheDocument();
  expect(screen.getByRole('list', { name: 'Order steps' })).toHaveTextContent(
    /Return asked/,
  );
});

test('the password has its own form', async () => {
  signIn();
  await renderApp(<ProfileRoute />);
  await userEvent.click(
    await screen.findByRole('button', { name: /change password/i }),
  );
  expect(await screen.findByText('Required')).toBeInTheDocument();
  expect(screen.getByText(/^at least 12 characters$/i)).toBeInTheDocument();
});

test('a new password is saved only with the right old one, and the user reads the result', async () => {
  signIn();
  db.users.get(1)!.password = 'old-password-123';
  await renderApp(<ProfileRoute />);
  const send = async (current: string) => {
    for (const [label, text] of [
      [/current password/i, current],
      [/new password/i, 'new-password-123'],
    ] as const) {
      await userEvent.clear(screen.getByLabelText(label));
      await userEvent.type(screen.getByLabelText(label), text);
    }
    await userEvent.click(
      screen.getByRole('button', { name: /change password/i }),
    );
  };
  await screen.findByLabelText(/current password/i);
  await send('wrong-password-1');
  expect(
    await screen.findByText(/current password is (wrong|not)/i),
  ).toBeInTheDocument();
  expect(db.users.get(1)!.password).toBe('old-password-123');

  let logins = 0;
  const count = ({ request }: { request: Request }) => {
    if (request.url.endsWith('/api/users/_login')) logins += 1;
  };
  server.events.on('request:start', count);
  await send('old-password-123');
  expect(await screen.findByText('Password changed')).toBeInTheDocument();
  expect(logins).toBe(1);
  server.events.removeListener('request:start', count);
});

test('a saved profile says so', async () => {
  signIn();
  await renderApp(<ProfileRoute />);
  await userEvent.type(await screen.findByLabelText(/bio/i), 'Hello');
  await userEvent.click(screen.getByRole('button', { name: /^save$/i }));
  expect(await screen.findByText('Profile saved')).toBeInTheDocument();
});

test('a buyer buys only a part of the cart', async () => {
  signIn();
  const first = db.cartItems.get(1)!;
  db.cartItems.set(2, {
    ...first,
    id: 2,
    seller_id: 3,
    seller_name: 'Toko Tiga',
  });
  await renderApp(<CartRoute />);
  expect(
    await screen.findByRole('link', { name: 'Checkout (2)' }),
  ).toHaveAttribute('href', '/app/checkout?items=1,2');

  await userEvent.click(
    screen.getByRole('checkbox', { name: 'Buy everything from Toko Tiga' }),
  );
  expect(screen.getByRole('link', { name: 'Checkout (1)' })).toHaveAttribute(
    'href',
    '/app/checkout?items=1',
  );
  const all = screen.getByRole('checkbox', { name: /everything in the cart/i });
  expect(all).not.toBeChecked();
  await userEvent.click(all);
  await userEvent.click(all);
  expect(screen.getByText(/choose what you want to buy/i)).toBeInTheDocument();
});

test('the checkout takes only the chosen items out of the cart', async () => {
  signIn();
  const [product] = db.products.values();
  db.products.set(product.id, { ...product, seller_id: 2 });
  const first = db.cartItems.get(1)!;
  db.cartItems.set(2, { ...first, id: 2 });
  await renderApp(<CheckoutRoute />, {
    path: '/app/checkout',
    url: '/app/checkout?items=2',
  });
  const place = await screen.findByRole('button', { name: /place order/i });
  await waitFor(() => expect(place).toBeEnabled());
  await userEvent.click(place);
  await waitFor(() => expect([...db.cartItems.keys()]).toEqual([1]));
});

test('a buyer without an address sees the form at once', async () => {
  signIn();
  db.addresses.clear();
  await renderApp(<CheckoutRoute />);
  expect(await screen.findByLabelText('Recipient name')).not.toHaveValue('');
  await userEvent.type(screen.getByLabelText('Phone'), 'abc');
  await userEvent.click(screen.getByRole('button', { name: /save address/i }));
  expect(await screen.findByText(/use a number like/i)).toBeInTheDocument();
});

test('"My orders" shows how many orders wait', async () => {
  signIn();
  const order = db.orders.get(99)!;
  db.orders.clear();
  db.orders.set(99, { ...order, status: 'paid' });
  db.orders.set(100, { ...order, id: 100, status: 'paid' });
  db.orders.set(101, { ...order, id: 101, status: 'completed' });
  await renderApp(<AccountHomeRoute />);
  expect(
    await screen.findByRole('link', { name: /2\s*to ship/i }),
  ).toBeVisible();
  expect(screen.getByRole('link', { name: 'To pay' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Completed' })).toBeVisible();
});

test('a product without choices shows no variant buttons', async () => {
  signIn();
  const [product] = db.products.values();
  const variant = { ...product.variants![0], options: [] };
  db.products.set(product.id, {
    ...product,
    seller_id: 2,
    variants: [variant],
  });
  db.variants.set(variant.id, variant);
  await renderApp(<ProductDetailRoute />, {
    path: '/products/:productId',
    url: `/products/${product.id}`,
  });
  expect(
    await screen.findByRole('button', { name: /buy now/i }),
  ).toBeInTheDocument();
  expect(screen.getByText('Variant')).not.toBeVisible();
});

test('a seller reads the option of an order, not the code', async () => {
  signIn();
  const order = db.orders.get(99)!;
  db.orders.set(99, { ...order, user_id: 2, seller_id: 1 });
  await renderApp(<OrderDetailRoute />, {
    path: '/app/orders/:orderId',
    url: '/app/orders/99',
  });
  const [item] = order.items;
  expect(
    (await screen.findAllByText(new RegExp(item.product_name)))[0],
  ).toBeInTheDocument();
  expect(
    screen.queryByText(new RegExp(item.variant_sku)),
  ).not.toBeInTheDocument();
});

test('a return is easy to find for a buyer', async () => {
  signIn();
  const order = db.orders.get(99)!;
  db.orders.clear();
  db.orders.set(99, { ...order, status: 'return_requested' });
  db.orders.set(100, { ...order, id: 100, status: 'return_disputed' });
  const view = await renderApp(<AccountHomeRoute />);
  const link = await screen.findByRole('link', { name: /2\s*returns/i });
  expect(link).toHaveAttribute('href', '/app/orders?status=returns');
  view.unmount();
  await renderApp(<OrdersRoute />, {
    path: '/app/orders',
    url: '/app/orders?status=returns',
  });
  expect(
    await screen.findByRole('button', { name: 'Returns (2)' }),
  ).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getAllByRole('link', { name: /order #/i })).toHaveLength(2);
});

test('an admin sees what waits for a decision', async () => {
  signIn();
  db.users.set(1, { ...db.users.get(1)!, is_admin: true });
  db.orders.set(99, { ...db.orders.get(99)!, status: 'return_disputed' });
  await renderApp(<AccountHomeRoute />);
  expect(
    await screen.findByRole('link', {
      name: /all orders and returns\s*1 to decide/i,
    }),
  ).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Banned users' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Categories' })).toBeVisible();
});
