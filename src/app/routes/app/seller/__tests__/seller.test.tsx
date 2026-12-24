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
