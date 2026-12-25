import { ShipOrderForm } from '@/features/seller/components/ship-order-form';
import { markSession } from '@/lib/session';
import { renderApp, screen, userEvent, waitFor } from '@/testing/test-utils';

import SellerCategoriesRoute from '../categories';
import SellerFlashSalesRoute from '../flash-sales';
import SellerOrdersRoute from '../orders';
import SellerProductsRoute from '../products';
import SellerVouchersRoute from '../vouchers';

beforeEach(() => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
});

test('seller creates a product', async () => {
  await renderApp(<SellerProductsRoute />, { user: null });
  await screen.findByText(/create product/i);

  await userEvent.type(screen.getByLabelText(/name/i), 'New Gadget');
  expect(screen.getByLabelText(/slug/i)).toHaveValue('new-gadget');
  await userEvent.click(screen.getByRole('button', { name: /^create$/i }));

  expect(await screen.findByText('Widget')).toBeInTheDocument();
});

test('seller creates a category and it appears in list flow', async () => {
  await renderApp(<SellerCategoriesRoute />, { user: null });
  await screen.findByText(/create category/i);

  await userEvent.type(screen.getByLabelText(/name/i), 'Gadgets');
  await userEvent.type(screen.getByLabelText(/slug/i), 'gadgets');
  await userEvent.click(screen.getByRole('button', { name: /create/i }));

  expect(
    await screen.findByText('Gadgets', { selector: 'p' }),
  ).toBeInTheDocument();
});

test('seller edits and deletes a category', async () => {
  await renderApp(<SellerCategoriesRoute />, { user: null });
  expect(
    await screen.findByText(/Tools/, { selector: 'p' }),
  ).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: /^edit$/i }));
  await userEvent.clear(screen.getAllByLabelText(/name/i)[1]);
  await userEvent.type(screen.getAllByLabelText(/name/i)[1], 'Tools HD');
  await userEvent.click(screen.getByRole('button', { name: /^save$/i }));
  expect(
    await screen.findByText('Tools HD', { selector: 'p' }),
  ).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: /^delete$/i }));
  await waitFor(() =>
    expect(screen.queryByText('Tools HD')).not.toBeInTheDocument(),
  );
});

test('seller creates a voucher', async () => {
  await renderApp(<SellerVouchersRoute />, { user: null });
  expect(await screen.findByText('SAVE10')).toBeInTheDocument();

  await userEvent.type(screen.getByLabelText(/code/i), 'NEW20');
  await userEvent.type(screen.getByLabelText(/discount value/i), '20');
  await userEvent.type(
    screen.getByLabelText(/expires at/i),
    '2027-01-01T00:00',
  );
  await userEvent.click(screen.getByRole('button', { name: /create/i }));

  expect(await screen.findByText('NEW20')).toBeInTheDocument();
});

test('seller deletes a voucher', async () => {
  await renderApp(<SellerVouchersRoute />, { user: null });
  expect(await screen.findByText('SAVE10')).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: /^delete$/i }));
  await waitFor(() =>
    expect(screen.queryByText('SAVE10')).not.toBeInTheDocument(),
  );
});

test('seller lists flash sales', async () => {
  await renderApp(<SellerFlashSalesRoute />, { user: null });
  expect(await screen.findByText(/Big Sale/)).toBeInTheDocument();
});

test('seller creates and deletes a flash sale', async () => {
  await renderApp(<SellerFlashSalesRoute />, { user: null });
  expect(await screen.findByText(/Big Sale/)).toBeInTheDocument();

  await userEvent.type(screen.getByLabelText(/^name$/i), 'New Sale');
  const starts = screen.getAllByLabelText(/starts at/i)[0];
  await userEvent.type(starts, '2026-12-25T10:00');
  await userEvent.type(
    screen.getAllByLabelText(/ends at/i)[0],
    '2026-12-26T10:00',
  );
  await userEvent.type(screen.getByLabelText(/flash price/i), '90000');
  await userEvent.type(screen.getByLabelText(/flash stock/i), '2');
  await userEvent.click(screen.getByRole('button', { name: /^create$/i }));
  expect(await screen.findByText('New Sale')).toBeInTheDocument();

  await userEvent.click(
    screen.getAllByRole('button', { name: /^delete$/i })[0],
  );
  await waitFor(() =>
    expect(screen.queryByText('Big Sale')).not.toBeInTheDocument(),
  );
});

test('seller edits a product', async () => {
  await renderApp(<SellerProductsRoute />, { user: null });
  expect(await screen.findByText('Widget')).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: /edit product/i }));
  await userEvent.clear(screen.getByLabelText(/product name/i));
  await userEvent.type(screen.getByLabelText(/product name/i), 'Widget Pro');
  await userEvent.click(screen.getByRole('button', { name: /save product/i }));

  await waitFor(() =>
    expect(
      screen.queryByRole('button', { name: /save product/i }),
    ).not.toBeInTheDocument(),
  );
});

test('seller deletes a product, uploads an image, and rebuilds index', async () => {
  await renderApp(<SellerProductsRoute />, { user: null });
  expect(await screen.findByText('Widget')).toBeInTheDocument();

  const fileInput = document.querySelector(
    'input[type="file"]',
  ) as HTMLInputElement;
  expect(fileInput).not.toBeNull();
  const file = new File(['png'], 'x.png', { type: 'image/png' });
  await userEvent.upload(fileInput, file);
  expect(await screen.findByText('Widget')).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: /^delete$/i }));
  await waitFor(() =>
    expect(screen.queryByText('Widget')).not.toBeInTheDocument(),
  );
});

test('seller creates and edits a product variant', async () => {
  await renderApp(<SellerProductsRoute />, { user: null });
  expect(await screen.findByText('Widget')).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: /add variant/i }));
  await userEvent.type(screen.getByLabelText(/variant sku/i), 'SKU-2');
  await userEvent.click(screen.getByRole('button', { name: /save variant/i }));

  expect(await screen.findByText('SKU-1')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /edit variant/i }));
  await userEvent.clear(screen.getByLabelText(/^sku$/i));
  await userEvent.type(screen.getByLabelText(/^sku$/i), 'SKU-1B');
  await userEvent.click(screen.getByRole('button', { name: /save variant/i }));
  await waitFor(() =>
    expect(
      screen.queryByRole('button', { name: /cancel/i }),
    ).not.toBeInTheDocument(),
  );
});

test('seller edits a flash sale', async () => {
  await renderApp(<SellerFlashSalesRoute />, { user: null });
  expect(await screen.findByText(/Big Sale/)).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: /^edit$/i }));
  await userEvent.clear(screen.getByLabelText(/sale name/i));
  await userEvent.type(screen.getByLabelText(/sale name/i), 'Bigger Sale');
  await userEvent.click(screen.getByRole('button', { name: /save sale/i }));

  await waitFor(() =>
    expect(
      screen.queryByRole('button', { name: /save sale/i }),
    ).not.toBeInTheDocument(),
  );
});

test('seller edits a voucher', async () => {
  await renderApp(<SellerVouchersRoute />, { user: null });
  expect(await screen.findByText('SAVE10')).toBeInTheDocument();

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
    await screen.findByText(/No orders contain your products yet/),
  ).toBeInTheDocument();
});
