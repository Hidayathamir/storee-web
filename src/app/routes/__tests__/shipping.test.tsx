import { http } from 'msw';

import CheckoutRoute from '@/app/routes/app/store/checkout';
import OrderDetailRoute from '@/app/routes/app/store/order-detail';
import { markSession } from '@/lib/session';
import { db } from '@/testing/mocks/db';
import { apiUrl, errorEnvelope } from '@/testing/mocks/handlers/shared';
import { server } from '@/testing/mocks/server';
import {
  renderApp,
  screen,
  userEvent,
  waitFor,
  within,
} from '@/testing/test-utils';

beforeEach(() => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
  db.products.set(1, { ...db.products.get(1)!, seller_id: 2 });
});

test('the buyer pays the price of the courier they choose', async () => {
  await renderApp(<CheckoutRoute />);
  const first = await screen.findByRole('radio', { name: /jne reg/i });
  expect(first).toBeChecked();
  expect(screen.getByText(/· 2,4 kg/)).toBeInTheDocument();
  expect(screen.getByText(/1\.534\.000/)).toBeInTheDocument();

  await userEvent.click(screen.getByRole('radio', { name: /sicepat halu/i }));
  expect(await screen.findByText(/1\.525\.000/)).toBeInTheDocument();
  expect(first).not.toBeChecked();

  const button = screen.getByRole('button', { name: /place order/i });
  await waitFor(() => expect(button).toBeEnabled());
  await userEvent.click(button);
  await screen.findByText(/order placed/i);
  const order = [...db.orders.values()].find((o) => o.id !== 99)!;
  expect([order.shipping_courier, order.shipping_cost, order.total]).toEqual([
    'SiCepat',
    27000,
    1525000,
  ]);
});

test('a voucher that cannot be used blocks the order', async () => {
  await renderApp(<CheckoutRoute />);
  const button = await screen.findByRole('button', { name: /place order/i });
  await waitFor(() => expect(button).toBeEnabled());
  await userEvent.type(screen.getByLabelText(/voucher code/i), 'NOPE');
  expect(button).toBeDisabled();
  expect(
    await screen.findByText(/this voucher cannot be used/i),
  ).toBeInTheDocument();
  expect(button).toBeDisabled();
  await userEvent.clear(screen.getByLabelText(/voucher code/i));
  await waitFor(() => expect(button).toBeEnabled());
});

test('the seller ships with the courier of the buyer', async () => {
  db.orders.set(99, {
    ...db.orders.get(99)!,
    status: 'paid',
    user_id: 2,
    shipping_courier: 'J&T',
    shipping_service: 'EZ',
    shipping_cost: 13000,
  });
  await renderApp(<OrderDetailRoute />, {
    path: '/app/orders/:orderId',
    url: '/app/orders/99',
  });
  expect(await screen.findByText(/shipping \(j&t ez\)/i)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /ship order/i }));
  expect(screen.getByText(/buyer chose/i)).toHaveTextContent('J&T EZ');
  expect(screen.queryByLabelText(/courier/i)).not.toBeInTheDocument();
  await userEvent.type(screen.getByLabelText(/tracking number/i), 'T1');
  await userEvent.click(screen.getByRole('button', { name: /^ship$/i }));
  await waitFor(() => expect(db.orders.get(99)!.status).toBe('shipped'));
  expect([...db.shipments.values()][0]).toMatchObject({
    courier: 'J&T',
    service: 'EZ',
  });
});

test('a failed price can be tried again', async () => {
  server.use(
    http.post(
      apiUrl('/api/cart/preview'),
      () => errorEnvelope('server error', 500),
      { once: true },
    ),
  );
  await renderApp(<CheckoutRoute />);
  expect(
    await screen.findByText(/could not calculate the total/i),
  ).toBeInTheDocument();
  const button = screen.getByRole('button', { name: /place order/i });
  expect(button).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: /try again/i }));
  expect(await screen.findByText(/1\.534\.000/)).toBeInTheDocument();
  expect(button).toBeEnabled();
});

test('the order page shows where the parcel is', async () => {
  const at = '2026-01-01T00:00:00Z';
  db.orders.set(99, { ...db.orders.get(99)!, status: 'shipped' });
  const shipment = {
    id: 1,
    order_id: 99,
    courier: 'JNE',
    service: 'REG',
    tracking_number: 'T1',
    status: 'shipped',
    shipped_at: at,
    delivered_at: null,
    events: [
      { status: 'picked_up', place: '', created_at: at },
      { status: 'in_transit', place: 'Bandung', created_at: at },
    ],
    created_at: at,
    updated_at: at,
  };
  db.shipments.set(1, shipment);
  await renderApp(<OrderDetailRoute />, {
    path: '/app/orders/:orderId',
    url: '/app/orders/99',
  });
  const list = await screen.findByRole('list', { name: 'Delivery steps' });
  const steps = within(list).getAllByRole('listitem');
  expect(steps).toHaveLength(4);
  expect(steps[1]).toHaveTextContent('On the way · Bandung');
  expect(steps[1]).toHaveAttribute('aria-current', 'step');
  expect(steps[2]).toHaveTextContent('Out for delivery (not yet)');
});
