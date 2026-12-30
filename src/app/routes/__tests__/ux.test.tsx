import { useLocation } from 'react-router';

import AccountHomeRoute from '@/app/routes/app/account/home';
import SellerProductsRoute from '@/app/routes/app/seller/products';
import CheckoutRoute from '@/app/routes/app/store/checkout';
import OrderDetailRoute from '@/app/routes/app/store/order-detail';
import ProductDetailRoute from '@/app/routes/product-detail';
import { addCartItem } from '@/features/cart/api/cart';
import { markSession } from '@/lib/session';
import { db } from '@/testing/mocks/db';
import { renderApp, screen, userEvent, waitFor } from '@/testing/test-utils';
import { savePendingCart } from '@/utils/pending-cart';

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
    await screen.findByText(/the buyer cancelled the order/i),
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
