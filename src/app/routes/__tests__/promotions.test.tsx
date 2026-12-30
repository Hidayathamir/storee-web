import SellerBundleDealsRoute from '@/app/routes/app/seller/bundle-deals';
import SellerFlashSalesRoute from '@/app/routes/app/seller/flash-sales';
import SellerVouchersRoute from '@/app/routes/app/seller/vouchers';
import CartRoute from '@/app/routes/app/store/cart';
import ProductDetailRoute from '@/app/routes/product-detail';
import ShopRoute from '@/app/routes/shop';
import { splitText } from '@/features/flash-sales/components/flash-info';
import { discountText } from '@/features/vouchers/utils/discount-text';
import { markSession } from '@/lib/session';
import { db } from '@/testing/mocks/db';
import {
  fireEvent,
  renderApp,
  screen,
  userEvent,
  within,
} from '@/testing/test-utils';

const create = () =>
  userEvent.click(screen.getByRole('button', { name: /^create$/i }));

const logIn = () => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
};

test('a flash sale asks for a product and says what is wrong at the field', async () => {
  logIn();
  db.flashSales.clear();
  await renderApp(<SellerFlashSalesRoute />, { user: null });
  await screen.findByRole('option', { name: /keyboard/i });
  await userEvent.type(screen.getByLabelText(/^name$/i), 'Payday');
  await userEvent.type(screen.getByLabelText(/flash price/i), '99000000');
  await userEvent.type(screen.getByLabelText(/flash stock/i), '99999');
  await create();
  expect(
    await screen.findByText('Choose a product', { selector: '[role=alert]' }),
  ).toBeVisible();

  await userEvent.selectOptions(screen.getByLabelText('Product'), '10');
  await create();
  expect(await screen.findByText(/use less than the normal/i)).toBeVisible();
  expect(screen.getByText(/only \d+ are in stock/i)).toBeVisible();
  expect(db.flashSales.size).toBe(0);

  const fill = async (label: RegExp, value: string) => {
    await userEvent.clear(screen.getByLabelText(label));
    await userEvent.type(screen.getByLabelText(label), value);
  };
  await fill(/flash price/i, '90000');
  await fill(/flash stock/i, '2');
  await create();
  expect(await screen.findByText('Payday')).toBeVisible();
  expect([...db.flashSales.values()][0].variants[0]).toMatchObject({
    variant_id: 10,
    flash_price: 90000,
  });
});

test('a voucher code has no spaces, and a percent voucher can have a maximum', async () => {
  logIn();
  await renderApp(<SellerVouchersRoute />, { user: null });
  await userEvent.type(await screen.findByLabelText('Code'), 'hemat 50');
  await userEvent.selectOptions(
    screen.getByLabelText('Discount type'),
    'percent',
  );
  await userEvent.type(screen.getByLabelText('Discount value'), '50');
  await userEvent.type(screen.getByLabelText('Maximum discount'), '20000');
  expect(screen.getByText(/50% off, up to/)).toHaveTextContent(
    /up to Rp\s20\.000$/,
  );
  await create();
  expect(await screen.findByText(/only letters and digits/i)).toBeVisible();

  await userEvent.clear(screen.getByLabelText('Code'));
  await userEvent.type(screen.getByLabelText('Code'), 'hemat50');
  await create();
  expect(await screen.findByText('HEMAT50')).toBeVisible();
  expect(
    [...db.vouchers.values()].find((v) => v.code === 'HEMAT50'),
  ).toMatchObject({ max_discount: 20000 });
  expect(screen.getByLabelText('Code')).toHaveValue('');
});

test('a voucher that makes an order free shows a warning', async () => {
  logIn();
  await renderApp(<SellerVouchersRoute />, { user: null });
  await userEvent.type(await screen.findByLabelText('Discount value'), '5000');
  expect(screen.getByText(/a small order is free/i)).toBeVisible();
  await userEvent.type(screen.getByLabelText('Min spend'), '20000');
  expect(screen.queryByText(/a small order is free/i)).not.toBeInTheDocument();
});

test('a used voucher shows only its limit and its end', async () => {
  logIn();
  db.vouchers.set(1, { ...db.vouchers.get(1)!, used_count: 2 });
  await renderApp(<SellerVouchersRoute />, { user: null });
  await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
  expect(screen.queryByLabelText('Voucher code')).not.toBeInTheDocument();
  const row = within(
    screen.getByRole('button', { name: 'Save voucher' }).closest('form')!,
  );
  await userEvent.clear(row.getByLabelText('Usage limit'));
  await userEvent.type(row.getByLabelText('Usage limit'), '50');
  await userEvent.click(row.getByRole('button', { name: 'Save voucher' }));
  expect(await screen.findByText(/used 2 of 50/i)).toBeVisible();
  expect(db.vouchers.get(1)).toMatchObject({
    code: 'HEMAT10',
    discount_value: 10,
    min_spend: 100000,
  });
});

test('a bundle deal starts now by default and shows what buyers see', async () => {
  logIn();
  await renderApp(<SellerBundleDealsRoute />, { user: null });
  await userEvent.type(await screen.findByLabelText('Name'), 'Two');
  await userEvent.type(screen.getByLabelText('Minimum quantity'), '2');
  await userEvent.type(screen.getByLabelText('Discount in percent'), '10');
  expect(
    screen.getByText('Buy 2 or more, get 10% off', { selector: 'strong' }),
  ).toBeVisible();
  expect(screen.getByLabelText('Starts at')).not.toHaveValue('');
  fireEvent.change(screen.getByLabelText('Ends at'), {
    target: { value: '2020-01-01T00:00' },
  });
  await create();
  expect(await screen.findByText(/must end after it starts/i)).toBeVisible();
});

test('a product shows the end of its flash sale, the units left and the vouchers', async () => {
  const sale = [...db.flashSales.values()][0];
  db.flashSales.set(sale.id, {
    ...sale,
    ends_at: new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
  });
  await renderApp(<ProductDetailRoute />, {
    user: null,
    path: '/products/:productId',
    url: '/products/1',
  });
  expect(await screen.findByText(/ends in 01:59:\d\d/)).toBeVisible();
  expect(screen.getByText('· 3 left')).toBeVisible();
  expect(await screen.findByText('Vouchers of this shop')).toBeVisible();
  expect(screen.getByText(/HEMAT10/)).toBeVisible();
});

test('the texts of a split price and of a discount are complete', () => {
  const item = { price: 200, flash_sale_price: 100, flash_available: 5 };
  expect(splitText(5, item)).toBeUndefined();
  expect(splitText(7, item)).toMatch(
    /^5 for Rp\s100 each, 2 for the normal price of Rp\s200\.$/,
  );
  const voucher = { discount_type: 'percent', discount_value: 50 };
  expect(
    discountText({ ...voucher, min_spend: 900, max_discount: 100 }),
  ).toMatch(/^50% off, up to Rp\s100, from Rp\s900$/);
  expect(discountText({ ...voucher, min_spend: 0, max_discount: 0 })).toBe(
    '50% off',
  );
});

test('a code that exists says so, and the form keeps the values', async () => {
  logIn();
  await renderApp(<SellerVouchersRoute />, { user: null });
  await userEvent.type(await screen.findByLabelText('Code'), 'hemat10');
  await userEvent.type(screen.getByLabelText('Discount value'), '5000');
  await create();
  expect(
    await screen.findByText(/another voucher on storee has this code/i),
  ).toBeVisible();
  expect(screen.getByLabelText('Code')).toHaveValue('hemat10');
});

test('a shop shows its vouchers to a guest', async () => {
  await renderApp(<ShopRoute />, {
    user: null,
    path: '/shops/:sellerId',
    url: '/shops/1',
  });
  expect(await screen.findByText('Vouchers of this shop')).toBeVisible();
  expect(screen.getByText(/HEMAT10/)).toBeVisible();
});

test('the cart says how many units have the flash price', async () => {
  logIn();
  db.cartItems.set(1, {
    ...db.cartItems.get(1)!,
    quantity: 3,
    price: 200,
    flash_sale_price: 100,
    flash_available: 1,
  });
  await renderApp(<CartRoute />);
  expect(
    await screen.findByText(/^1 for Rp\s100 each, 2 for the normal price/),
  ).toBeVisible();
});
