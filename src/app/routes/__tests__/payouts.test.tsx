import { http } from 'msw';

import SellerPayoutsRoute from '@/app/routes/app/seller/payouts';
import { markSession } from '@/lib/session';
import { db } from '@/testing/mocks/db';
import { apiUrl, errorEnvelope } from '@/testing/mocks/handlers/shared';
import { server } from '@/testing/mocks/server';
import { renderApp, screen, userEvent, waitFor } from '@/testing/test-utils';

beforeEach(() => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
});

const release = (amount: number) =>
  db.orders.set(99, {
    ...db.orders.get(99)!,
    seller_id: 1,
    status: 'completed',
    seller_amount: amount,
  });

const fill = async (values: Record<string, string>) => {
  for (const [label, value] of Object.entries(values)) {
    const input = await screen.findByLabelText(label);
    await userEvent.clear(input);
    await userEvent.type(input, value);
  }
  await userEvent.click(screen.getByRole('button', { name: 'Pay out' }));
};
const valid = {
  Amount: '30000',
  Bank: 'BCA',
  'Account number': '0012345678',
  'Account holder': 'Shop Owner',
};

test('a seller pays out a part of the money', async () => {
  release(50_000);
  await renderApp(<SellerPayoutsRoute />);
  expect(await screen.findByText('No payouts yet')).toBeInTheDocument();
  await fill({ ...valid, Amount: '50001', 'Account number': '12a' });
  expect(await screen.findByText(/^At most/)).toBeInTheDocument();
  expect(screen.getByText('Use 5 to 20 digits')).toBeInTheDocument();
  expect(db.payouts.size).toBe(0);

  await fill(valid);
  expect(await screen.findAllByText('BCA ••••5678')).toHaveLength(2);
  expect(screen.queryByText(/0012345678/)).not.toBeInTheDocument();
  await waitFor(() =>
    expect(screen.getAllByRole('definition')[2]).toHaveTextContent(/20[.,]000/),
  );

  // The reason only the amount is filled is because the second payout goes to the same account.
  await fill({ Amount: '12000' });
  await waitFor(() => expect(db.payouts.size).toBe(2));
  expect([...db.payouts.values()][1]).toMatchObject({
    amount: 12000,
    bank_name: 'BCA',
    account_ending: '5678',
  });
});

test('a second try after a lost answer does not pay out twice', async () => {
  release(80_000);
  const ids: string[] = [];
  server.use(
    http.post(
      apiUrl('/api/payouts'),
      async ({ request }) => {
        const body = (await request.clone().json()) as { request_id: string };
        ids.push(body.request_id);
        return errorEnvelope('the answer is lost', 500);
      },
      { once: true },
    ),
  );
  await renderApp(<SellerPayoutsRoute />);
  await fill(valid);
  await waitFor(() => expect(ids).toHaveLength(1));
  expect(
    await screen.findByText('Storee has a problem. Try again in a moment.'),
  ).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Pay out' }));
  await waitFor(() => expect(db.payouts.size).toBe(1));
  expect([...db.payouts.values()][0].request_id).toBe(ids[0]);

  await userEvent.click(
    await screen.findByRole('button', { name: /use another account/i }),
  );
  await fill(valid);
  await waitFor(() => expect(db.payouts.size).toBe(2));
  expect([...db.payouts.values()][1].request_id).not.toBe(ids[0]);
});

test('a small balance shows no form', async () => {
  release(9_999);
  await renderApp(<SellerPayoutsRoute />);
  expect(await screen.findByText(/You can pay out/)).toBeInTheDocument();
  expect(screen.queryByLabelText('Amount')).not.toBeInTheDocument();
});
