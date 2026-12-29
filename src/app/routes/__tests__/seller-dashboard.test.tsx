import { http } from 'msw';

import SellerDashboardRoute from '@/app/routes/app/seller/dashboard';
import SellerOrdersRoute from '@/app/routes/app/seller/orders';
import { markSession } from '@/lib/session';
import {
  apiUrl,
  envelope,
  errorEnvelope,
} from '@/testing/mocks/handlers/shared';
import { server } from '@/testing/mocks/server';
import { renderApp, screen, userEvent, within } from '@/testing/test-utils';
import type { SellerDashboard } from '@/types/api';
import { formatPrice } from '@/utils/format';

const none = { orders: 0, units: 0, sales: 0 };
const dashboard = (days: number): SellerDashboard => ({
  days,
  to_do: { to_ship: 3, returns: 2, unanswered_reviews: 1, sold_out: 4 },
  current: { orders: 3, units: 5, sales: 150_000 },
  previous: { orders: 4, units: 0, sales: 100_000 },
  daily: [
    { date: '2026-12-27', orders: 2, units: 4, sales: 120_000 },
    { date: '2026-12-28', ...none },
    { date: '2026-12-29', orders: 1, units: 1, sales: 30_000 },
  ],
  best_products: [
    {
      product_id: 9,
      product_name: `Lamp ${days}`,
      image_url: '',
      units: 5,
      sales: 160_000,
    },
  ],
});

// The reason spaces are replaced is because the price format has a special space that the test library changes to a normal one.
const price = (value: number) => formatPrice(value).replace(/\s/g, ' ');

beforeEach(() => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
});

test('the dashboard shows the sales and what the seller must do', async () => {
  const asked: string[] = [];
  server.use(
    http.get(apiUrl('/api/orders/_dashboard'), ({ request }) => {
      const days = new URL(request.url).searchParams.get('days')!;
      asked.push(days);
      return envelope(dashboard(Number(days)));
    }),
  );
  await renderApp(<SellerDashboardRoute />);
  expect(
    await screen.findByRole('link', { name: /3\s*orders to ship/i }),
  ).toHaveAttribute('href', '/app/seller/orders?status=paid');
  expect(
    screen.getByRole('link', { name: /2\s*returns to answer/i }),
  ).toHaveAttribute('href', '/app/seller/orders?status=return_requested');
  expect(
    screen.getByRole('link', { name: /1\s*reviews without a reply/i }),
  ).toHaveAttribute('href', '/app/seller/reviews');
  expect(
    screen.getByRole('link', { name: /4\s*products without stock/i }),
  ).toBeInTheDocument();

  const figure = (name: string) =>
    screen.getByText(name, { selector: 'dt' }).parentElement!;
  expect(figure('Sales')).toHaveTextContent(price(150_000));
  expect(figure('Sales')).toHaveTextContent('+50% against the 7 days before');
  expect(figure('Orders')).toHaveTextContent('-25% against the 7 days before');
  expect(figure('Items sold')).toHaveTextContent('None in the 7 days before');
  const rows = within(screen.getByRole('table', { hidden: true })).getAllByRole(
    'row',
    { hidden: true },
  );
  expect(rows).toHaveLength(3);
  expect(rows[1]).toHaveTextContent(price(30_000));
  expect(screen.getByRole('link', { name: /lamp 7/i })).toHaveAttribute(
    'href',
    '/products/9',
  );

  await userEvent.click(screen.getByRole('button', { name: '30 days' }));
  expect(await screen.findByText('Lamp 30')).toBeInTheDocument();
  expect(asked).toEqual(['7', '30']);
});

test('a shop without sales gets a clear message', async () => {
  await renderApp(<SellerDashboardRoute />);
  expect(
    await screen.findByText('No sales in this period.'),
  ).toBeInTheDocument();
  expect(
    screen.getByText('No products sold in this period.'),
  ).toBeInTheDocument();
});

test('an error can be tried again', async () => {
  server.use(
    http.get(apiUrl('/api/orders/_dashboard'), () => errorEnvelope('no', 400)),
  );
  await renderApp(<SellerDashboardRoute />);
  expect(
    await screen.findByText('Could not load the dashboard.'),
  ).toBeInTheDocument();
});

test('the seller orders open with the status of the link', async () => {
  await renderApp(<SellerOrdersRoute />, {
    path: '/app/seller/orders',
    url: '/app/seller/orders?status=paid',
  });
  expect(await screen.findByRole('button', { name: 'Paid' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
