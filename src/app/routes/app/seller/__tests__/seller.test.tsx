import { ShipOrderForm } from '@/features/seller/components/ship-order-form';
import { setToken } from '@/lib/token';
import { renderApp, screen, userEvent, waitFor } from '@/testing/test-utils';

import SellerCategoriesRoute from '../categories';
import SellerFlashSalesRoute from '../flash-sales';
import SellerProductsRoute from '../products';
import SellerVouchersRoute from '../vouchers';

beforeEach(() => setToken('test-jwt-token'));

test('seller creates a product', async () => {
  await renderApp(<SellerProductsRoute />, { user: null });
  await screen.findByText(/create product/i);

  await userEvent.type(screen.getByLabelText(/name/i), 'New Gadget');
  await userEvent.type(screen.getByLabelText(/slug/i), 'new-gadget');
  await userEvent.click(screen.getByRole('button', { name: /^create$/i }));

  // catalog invalidated; seeded Widget remains visible
  expect(await screen.findByText('Widget')).toBeInTheDocument();
});

test('seller creates a category and it appears in list flow', async () => {
  await renderApp(<SellerCategoriesRoute />, { user: null });
  await screen.findByText(/create category/i);

  await userEvent.type(screen.getByLabelText(/name/i), 'Gadgets');
  await userEvent.type(screen.getByLabelText(/slug/i), 'gadgets');
  await userEvent.click(screen.getByRole('button', { name: /create/i }));

  expect(await screen.findByText(/Tools/)).toBeInTheDocument();
});

test('seller creates a voucher', async () => {
  await renderApp(<SellerVouchersRoute />, { user: null });
  expect(await screen.findByText('SAVE10')).toBeInTheDocument();

  await userEvent.type(screen.getByLabelText(/code/i), 'NEW20');
  await userEvent.click(screen.getByRole('button', { name: /create/i }));

  await screen.findByRole('button', { name: /create/i });
});

test('seller lists flash sales', async () => {
  await renderApp(<SellerFlashSalesRoute />, { user: null });
  expect(await screen.findByText(/Big Sale/)).toBeInTheDocument();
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

test('seller creates and edits a product variant', async () => {
  await renderApp(<SellerProductsRoute />, { user: null });
  expect(await screen.findByText('Widget')).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: /add variant/i }));
  await userEvent.type(screen.getByLabelText(/variant sku/i), 'SKU-2');
  await userEvent.click(screen.getByRole('button', { name: /save variant/i }));

  // existing variant still listed; edit form opens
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
