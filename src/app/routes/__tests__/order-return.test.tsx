import AdminOrdersRoute from '@/app/routes/app/admin/orders';
import SellerOrdersRoute from '@/app/routes/app/seller/orders';
import OrderDetailRoute from '@/app/routes/app/store/order-detail';
import { markSession } from '@/lib/session';
import { db, StoredOrder } from '@/testing/mocks/db';
import { renderApp, screen, userEvent, waitFor } from '@/testing/test-utils';

const request = {
  order_id: 99,
  reason: 'damaged',
  detail: 'The glass is broken',
  seller_note: '',
  decision: '' as const,
  photo_ids: [],
  created_at: '2026-01-01T00:00:00Z',
};

const setOrder = (change: Partial<StoredOrder>) =>
  db.orders.set(99, { ...db.orders.get(99)!, ...change });

// The reason the item seller is changed too is because the page takes the seller from the items.
const soldBy = (id: number) => ({
  seller_id: id,
  items: db.orders.get(99)!.items.map((i) => ({ ...i, seller_id: id })),
});

const openOrder = () =>
  renderApp(<OrderDetailRoute />, {
    path: '/app/orders/:orderId',
    url: '/app/orders/99',
  });

beforeEach(() => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});
afterEach(() => vi.restoreAllMocks());

test('the buyer of a shipped order asks for a return', async () => {
  setOrder({ status: 'shipped', ...soldBy(2) });
  await openOrder();

  await userEvent.click(
    await screen.findByRole('button', { name: /return and refund/i }),
  );
  await userEvent.click(screen.getByRole('button', { name: /send request/i }));
  expect(await screen.findByText('Required')).toBeInTheDocument();
  await userEvent.selectOptions(screen.getByLabelText(/reason/i), 'damaged');
  await userEvent.type(screen.getByLabelText(/what is wrong/i), 'It broke');
  await userEvent.click(screen.getByRole('button', { name: /send request/i }));

  expect(await screen.findByText(/seller must answer/i)).toBeInTheDocument();
  expect(screen.getByText(/buyer: it broke/i)).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: /approve/i }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: /confirm receipt/i }),
  ).toBeInTheDocument();
});

test('the seller approves a return', async () => {
  setOrder({ user_id: 2, status: 'return_requested', return_request: request });
  await openOrder();

  await userEvent.click(
    await screen.findByRole('button', { name: /approve refund/i }),
  );
  await userEvent.click(screen.getByRole('button', { name: /yes, refund/i }));
  expect(await screen.findByText(/went back to the buyer/i)).toHaveTextContent(
    /the return was approved/i,
  );
  expect(
    screen.queryByRole('button', { name: /reject return/i }),
  ).not.toBeInTheDocument();
});

test('the seller disputes a return with a reason', async () => {
  setOrder({ user_id: 2, status: 'return_requested', return_request: request });
  await openOrder();

  await userEvent.click(
    await screen.findByRole('button', { name: /dispute/i }),
  );
  await userEvent.click(screen.getByRole('button', { name: /send dispute/i }));
  expect(await screen.findByText('Required')).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText(/not agree/i), 'It was fine');
  await userEvent.click(screen.getByRole('button', { name: /send dispute/i }));
  expect(await screen.findByText(/storee decides/i)).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: /reject return/i }),
  ).not.toBeInTheDocument();
});

test('an admin finds a dispute and rejects the return', async () => {
  db.users.set(1, { ...db.users.get(1)!, is_admin: true });
  setOrder({
    user_id: 2,
    status: 'return_disputed',
    return_request: request,
    ...soldBy(3),
  });
  const view = await renderApp(<AdminOrdersRoute />);
  expect(
    await screen.findByRole('link', { name: /order #99/i }),
  ).toBeInTheDocument();
  view.unmount();

  await openOrder();
  await userEvent.click(
    await screen.findByRole('button', { name: /reject return/i }),
  );
  await userEvent.click(screen.getByRole('button', { name: /reject return/i }));
  expect(await screen.findByText('Required')).toBeInTheDocument();
  expect(db.orders.get(99)!.status).toBe('return_disputed');
  await userEvent.type(screen.getByLabelText(/^reason/i), 'No damage to see');
  await userEvent.click(screen.getByRole('button', { name: /reject return/i }));
  await waitFor(() => expect(db.orders.get(99)!.status).toBe('completed'));
  expect(await screen.findByText(/rejected by storee/i)).toBeInTheDocument();
  expect(screen.getByText('Storee: No damage to see')).toBeInTheDocument();
});

test('a seller sees held and released money', async () => {
  setOrder({ status: 'paid', seller_amount: 5000 });
  db.orders.set(100, {
    ...db.orders.get(99)!,
    id: 100,
    status: 'completed',
    seller_amount: 7000,
  });
  await renderApp(<SellerOrdersRoute />);
  const line = await screen.findByRole('link', { name: /pay out/i });
  expect(line).toHaveTextContent(/Available Rp\s7[.,]000/);
  expect(line).toHaveTextContent(/Held Rp\s5[.,]000/);
  expect(line).toHaveAttribute('href', '/app/seller/payouts');
});

test('the shop gets nothing for a cancelled order', async () => {
  setOrder({ user_id: 2, status: 'cancelled' });
  await openOrder();
  const label = await screen.findByText(/the shop gets/i);
  expect(label.parentElement).not.toHaveTextContent(/1[.,]498/);
});
