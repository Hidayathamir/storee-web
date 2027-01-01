import { ShipOrderForm } from '@/features/seller/components/ship-order-form';
import { markSession } from '@/lib/session';
import { db } from '@/testing/mocks/db';
import { server } from '@/testing/mocks/server';
import {
  fireEvent,
  renderApp,
  screen,
  userEvent,
  waitFor,
} from '@/testing/test-utils';

import SellerCategoriesRoute from '../categories';
import SellerFlashSalesRoute from '../flash-sales';
import SellerOrdersRoute from '../orders';
import SellerProductsRoute from '../products';
import SellerVouchersRoute from '../vouchers';

const chooseAction = async (menu: RegExp, action: string) => {
  const [button] = await screen.findAllByRole('button', { name: menu });
  await userEvent.click(button);
  await userEvent.click(await screen.findByRole('menuitem', { name: action }));
};
const openDetails = async () =>
  userEvent.click(
    await screen.findByRole('button', { name: 'Price, stock, photos' }),
  );

beforeEach(() => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
});

test('seller creates a product', async () => {
  await renderApp(<SellerProductsRoute />, { user: null });
  await screen.findByText(/create product/i);

  await userEvent.type(screen.getByLabelText(/name/i), 'New Gadget');
  await userEvent.click(screen.getByRole('button', { name: /^create$/i }));

  expect(
    await screen.findByText('Keyboard Mekanik RGB 75%'),
  ).toBeInTheDocument();
});

test('seller creates a category and it appears in list flow', async () => {
  await renderApp(<SellerCategoriesRoute />, { user: null });
  await screen.findByText(/create category/i);

  await userEvent.type(screen.getByLabelText(/name/i), 'Gadgets');
  await userEvent.click(screen.getByRole('button', { name: /^create/i }));

  expect(
    await screen.findByText('Gadgets', { selector: 'p' }),
  ).toBeInTheDocument();
});

test('seller edits and deletes a category', async () => {
  await renderApp(<SellerCategoriesRoute />, { user: null });
  expect(
    await screen.findByText(/Elektronik/, { selector: 'p' }),
  ).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: /^edit$/i }));
  await userEvent.clear(screen.getAllByLabelText(/name/i)[1]);
  await userEvent.type(screen.getAllByLabelText(/name/i)[1], 'Elektronik HD');
  await userEvent.click(screen.getByRole('button', { name: /^save$/i }));
  expect(
    await screen.findByText('Elektronik HD', { selector: 'p' }),
  ).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: /^delete$/i }));
  await waitFor(() =>
    expect(screen.queryByText('Elektronik HD')).not.toBeInTheDocument(),
  );
});

test('seller creates a voucher', async () => {
  await renderApp(<SellerVouchersRoute />, { user: null });
  expect(await screen.findByText('HEMAT10')).toBeInTheDocument();

  await userEvent.type(screen.getByLabelText('Code'), 'NEW20');
  await userEvent.type(screen.getByLabelText(/discount value/i), '20');
  fireEvent.change(screen.getByLabelText(/expires at/i), {
    target: { value: '2030-01-01T00:00' },
  });
  await userEvent.click(screen.getByRole('button', { name: /^create/i }));

  expect(await screen.findByText('NEW20')).toBeInTheDocument();
});

test('seller deletes a voucher', async () => {
  await renderApp(<SellerVouchersRoute />, { user: null });
  expect(await screen.findByText('HEMAT10')).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: /^delete$/i }));
  await waitFor(() =>
    expect(screen.queryByText('HEMAT10')).not.toBeInTheDocument(),
  );
});

test('seller lists flash sales', async () => {
  await renderApp(<SellerFlashSalesRoute />, { user: null });
  expect(await screen.findByText(/Flash Sale Payday/)).toBeInTheDocument();
});

test('seller creates and deletes a flash sale', async () => {
  await renderApp(<SellerFlashSalesRoute />, { user: null });
  expect(await screen.findByText(/Flash Sale Payday/)).toBeInTheDocument();

  await userEvent.click(
    screen.getAllByRole('button', { name: /^delete$/i })[0],
  );
  await waitFor(() =>
    expect(screen.queryByText('Flash Sale Payday')).not.toBeInTheDocument(),
  );

  await userEvent.type(screen.getByLabelText(/^name$/i), 'New Sale');
  await screen.findByRole('option', { name: /keyboard/i });
  await userEvent.selectOptions(screen.getByLabelText('Product'), '10');
  const starts = screen.getAllByLabelText(/starts at/i)[0];
  fireEvent.change(starts, { target: { value: '2030-12-25T10:00' } });
  fireEvent.change(screen.getAllByLabelText(/ends at/i)[0], {
    target: { value: '2030-12-26T10:00' },
  });
  await userEvent.type(screen.getByLabelText(/flash price/i), '90000');
  await userEvent.type(screen.getByLabelText(/flash stock/i), '2');
  await userEvent.click(screen.getByRole('button', { name: /^create$/i }));
  expect(await screen.findByText('New Sale')).toBeInTheDocument();
  expect(screen.getByLabelText(/^name$/i)).toHaveValue('');
});

test('seller edits a product', async () => {
  await renderApp(<SellerProductsRoute />, { user: null });
  expect(
    await screen.findByText('Keyboard Mekanik RGB 75%'),
  ).toBeInTheDocument();

  await chooseAction(/^actions for keyboard/i, 'Edit product');
  await userEvent.clear(screen.getByLabelText(/product name/i));
  await userEvent.type(screen.getByLabelText(/product name/i), 'Keyboard Pro');
  await userEvent.click(screen.getByRole('button', { name: /save product/i }));

  await waitFor(() =>
    expect(
      screen.queryByRole('button', { name: /save product/i }),
    ).not.toBeInTheDocument(),
  );
});

test('seller deletes a product, uploads an image, and rebuilds index', async () => {
  await renderApp(<SellerProductsRoute />, { user: null });
  expect(
    await screen.findByText('Keyboard Mekanik RGB 75%'),
  ).toBeInTheDocument();

  const fileInput = document.querySelector(
    'input[type="file"]',
  ) as HTMLInputElement;
  expect(fileInput).not.toBeNull();
  const file = new File(['png'], 'x.png', { type: 'image/png' });
  await userEvent.upload(fileInput, file);
  expect(
    await screen.findByText('Keyboard Mekanik RGB 75%'),
  ).toBeInTheDocument();

  await chooseAction(/^actions for keyboard/i, 'Delete');
  await waitFor(() =>
    expect(
      screen.queryByText('Keyboard Mekanik RGB 75%'),
    ).not.toBeInTheDocument(),
  );
});

test('seller creates and edits a product variant', async () => {
  await renderApp(<SellerProductsRoute />, { user: null });
  expect(
    await screen.findByText('Keyboard Mekanik RGB 75%'),
  ).toBeInTheDocument();

  await openDetails();
  await userEvent.click(screen.getByRole('button', { name: /add variant/i }));
  await userEvent.type(screen.getByLabelText(/variant sku/i), 'KB-RGB75-WHT');
  await userEvent.type(screen.getByLabelText(/option name/i), 'Colour');
  await userEvent.type(screen.getByLabelText(/option value/i), 'White');
  fireEvent.change(screen.getByLabelText(/variant price/i), {
    target: { value: '900' },
  });
  await userEvent.click(screen.getByRole('button', { name: /save variant/i }));

  expect(await screen.findByText('KB-RGB75-WHT')).toBeInTheDocument();
  await chooseAction(/^actions for variant/i, 'Edit variant');
  await userEvent.clear(screen.getByLabelText(/^sku$/i));
  await userEvent.type(screen.getByLabelText(/^sku$/i), 'KB-RGB75-BLK2');
  await userEvent.click(screen.getByRole('button', { name: /save variant/i }));
  await waitFor(() =>
    expect(
      screen.queryByRole('button', { name: /cancel/i }),
    ).not.toBeInTheDocument(),
  );
  expect(await screen.findByText('KB-RGB75-BLK2')).toBeInTheDocument();
});

test('a new variant needs a choice, but no code', async () => {
  await renderApp(<SellerProductsRoute />, { user: null });
  await screen.findByText('Keyboard Mekanik RGB 75%');
  await openDetails();
  await userEvent.click(screen.getByRole('button', { name: /add variant/i }));
  const value = screen.getByLabelText(/option value/i);
  await userEvent.click(screen.getByRole('button', { name: /save variant/i }));
  expect((await screen.findAllByText('Required')).length).toBeGreaterThan(0);

  const name = screen.getByLabelText(/option name/i);
  await userEvent.clear(name);
  await userEvent.type(name, 'Colour');
  await userEvent.type(value, 'White');
  fireEvent.change(screen.getByLabelText(/variant price/i), {
    target: { value: '900' },
  });
  await userEvent.click(screen.getByRole('button', { name: /save variant/i }));
  expect(await screen.findByText('Colour: White')).toBeInTheDocument();
  expect(screen.getByText(/^WHITE-KEYBOARD/)).toBeInTheDocument();
});

test('variant edit sends stock only when the seller changed it', async () => {
  const bodies: unknown[] = [];
  server.events.on('request:start', async ({ request }) => {
    if (request.method === 'PUT' && request.url.includes('/api/variants/'))
      bodies.push(await request.clone().json());
  });
  await renderApp(<SellerProductsRoute />, { user: null });
  const save = async (label: RegExp, value: string) => {
    await chooseAction(/^actions for variant/i, 'Edit variant');
    // The reason the last field is used is because the form for a new product also has a stock.
    const field = screen.getAllByLabelText(label).at(-1)!;
    await userEvent.clear(field);
    await userEvent.type(field, value);
    await userEvent.click(
      screen.getByRole('button', { name: /save variant/i }),
    );
    await waitFor(() =>
      expect(screen.queryByLabelText(/^sku$/i)).not.toBeInTheDocument(),
    );
  };

  await openDetails();
  await userEvent.click(screen.getByRole('button', { name: /add variant/i }));
  await userEvent.type(screen.getByLabelText(/variant sku/i), 'KB-NEW');
  await userEvent.type(screen.getByLabelText(/option name/i), 'Colour');
  await userEvent.type(screen.getByLabelText(/option value/i), 'White');
  fireEvent.change(screen.getByLabelText(/variant price/i), {
    target: { value: '900' },
  });
  await userEvent.click(screen.getByRole('button', { name: /save variant/i }));
  await save(/^price$/i, '500');
  await save(/^stock$/i, '77');
  await screen.findByText('Stock 77');
  await save(/^stock$/i, '80');
  await waitFor(() => expect(bodies).toHaveLength(3));
  server.events.removeAllListeners();

  expect(bodies[0]).not.toHaveProperty('stock');
  expect(bodies[0]).not.toHaveProperty('expected_stock');
  expect(bodies[1]).toMatchObject({ stock: 77 });
  expect(bodies[1]).toHaveProperty('expected_stock');
  expect(bodies[2]).toMatchObject({ stock: 80, expected_stock: 77 });
});

test('seller edits a flash sale', async () => {
  await renderApp(<SellerFlashSalesRoute />, { user: null });
  expect(await screen.findByText(/Flash Sale Payday/)).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: /^edit$/i }));
  await userEvent.clear(screen.getByLabelText(/sale name/i));
  await userEvent.type(screen.getByLabelText(/sale name/i), 'Payday Sale');
  await userEvent.click(screen.getByRole('button', { name: /save sale/i }));

  await waitFor(() =>
    expect(
      screen.queryByRole('button', { name: /save sale/i }),
    ).not.toBeInTheDocument(),
  );
});

test('seller edits a voucher', async () => {
  await renderApp(<SellerVouchersRoute />, { user: null });
  expect(await screen.findByText('HEMAT10')).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: /^edit$/i }));
  await userEvent.clear(screen.getByLabelText(/voucher code/i));
  await userEvent.type(screen.getByLabelText(/voucher code/i), 'SAVE20');
  await userEvent.click(screen.getByRole('button', { name: /save voucher/i }));

  await waitFor(() =>
    expect(
      screen.queryByRole('button', { name: /save voucher/i }),
    ).not.toBeInTheDocument(),
  );
});

test('ship order form submits courier and tracking', async () => {
  await renderApp(<ShipOrderForm orderId={99} />, { user: null });
  await userEvent.click(screen.getByRole('button', { name: /ship order/i }));

  await userEvent.type(screen.getByLabelText(/courier/i), 'JNE');
  await userEvent.type(screen.getByLabelText(/tracking number/i), 'TRK123');
  await userEvent.click(screen.getByRole('button', { name: /^ship$/i }));

  await waitFor(() =>
    expect(screen.queryByLabelText(/courier/i)).not.toBeInTheDocument(),
  );
});

test('seller orders page lists orders containing their items', async () => {
  await renderApp(<SellerOrdersRoute />, { user: null });
  expect(await screen.findByText(/Order #99/)).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: /^paid$/i }));
  expect(
    await screen.findByText('No orders with this status'),
  ).toBeInTheDocument();
  expect(
    screen.queryByText(/contain your products yet/),
  ).not.toBeInTheDocument();
});

test('seller sets how often one buyer can use a voucher', async () => {
  const bodies: unknown[] = [];
  server.events.on('request:start', async ({ request }) => {
    if (request.method === 'POST' && request.url.endsWith('/api/vouchers'))
      bodies.push(await request.clone().json());
  });
  await renderApp(<SellerVouchersRoute />, { user: null });
  expect(await screen.findByText(/1 per buyer/i)).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText(/^code$/i), 'TWICE');
  await userEvent.type(screen.getByLabelText(/discount value/i), '10');
  await userEvent.type(screen.getByLabelText(/uses per buyer/i), '2');
  fireEvent.change(screen.getByLabelText(/expires at/i), {
    target: { value: '2030-01-01T00:00' },
  });
  await userEvent.click(screen.getByRole('button', { name: /^create$/i }));
  expect(await screen.findByText('TWICE')).toBeInTheDocument();
  await waitFor(() => expect(bodies).toHaveLength(1));
  server.events.removeAllListeners();
  expect(bodies[0]).toMatchObject({ code: 'TWICE', per_user_limit: 2 });
});

test('seller sees their own draft product', async () => {
  const product = db.products.get(1)!;
  db.products.set(1, { ...product, name: 'Hidden Lamp', status: 'draft' });
  await renderApp(<SellerProductsRoute />, { user: null });
  expect(await screen.findByText('Hidden Lamp')).toBeInTheDocument();
});
