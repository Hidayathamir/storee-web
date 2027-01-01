import { http } from 'msw';

import { markSession } from '@/lib/session';
import { db } from '@/testing/mocks/db';
import {
  apiUrl,
  envelope,
  listEnvelope,
  mockProduct,
  mockUser,
} from '@/testing/mocks/handlers/shared';
import { server } from '@/testing/mocks/server';
import {
  fireEvent,
  renderApp,
  screen,
  userEvent,
  waitFor,
  within,
} from '@/testing/test-utils';

import AddressesRoute from '../app/account/addresses';
import NotificationsRoute from '../app/account/notifications';
import ProfileRoute from '../app/account/profile';
import WishlistRoute from '../app/account/wishlist';
import OrderDetailRoute from '../app/store/order-detail';
import OrdersRoute from '../app/store/orders';
import VerifyEmailRoute from '../auth/verify-email';
import ShopRoute from '../shop';

beforeEach(() => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
});

const now = '2026-01-01T00:00:00Z';

test('addresses page lists saved address and creates a new one', async () => {
  await renderApp(<AddressesRoute />, {
    user: null,
    path: '/app/addresses',
    url: '/app/addresses',
  });
  expect(await screen.findByText(/Rizky Pratama/)).toBeInTheDocument();

  // The reason this test uses the first match is because duplicate labels exist in the create form and the edit details.
  await userEvent.type(
    screen.getAllByLabelText(/recipient name/i)[0],
    'John Smith',
  );
  await userEvent.type(screen.getAllByLabelText(/^phone$/i)[0], '0899');
  await userEvent.selectOptions(screen.getByLabelText('Label'), 'office');
  await screen.findByRole('option', { name: 'Bali' });
  await userEvent.selectOptions(screen.getByLabelText('Province'), 'Aceh');
  await userEvent.selectOptions(
    screen.getByLabelText('City'),
    'Kota Banda Aceh',
  );
  await userEvent.selectOptions(screen.getByLabelText('Province'), 'Bali');
  expect(screen.getByLabelText('City')).toHaveValue('');
  await userEvent.selectOptions(screen.getByLabelText('City'), 'Kab. Badung');
  await userEvent.selectOptions(screen.getByLabelText('District'), 'Kuta');
  await userEvent.type(screen.getAllByLabelText(/postal code/i)[0], '80361');
  await userEvent.type(
    screen.getAllByLabelText(/full address detail/i)[0],
    'Jl. Pantai 2',
  );
  await userEvent.click(screen.getByRole('button', { name: /^add$/i }));

  expect(await screen.findByText(/Rizky Pratama/)).toBeInTheDocument();
});

test('wishlist page shows seeded product', async () => {
  server.use(
    http.get(apiUrl('/api/wishlist'), () =>
      listEnvelope([
        {
          id: 1,
          user_id: 1,
          product_id: mockProduct.id,
          product: mockProduct,
          created_at: now,
          updated_at: now,
        },
      ]),
    ),
  );
  await renderApp(<WishlistRoute />, {
    user: null,
    path: '/app/wishlist',
    url: '/app/wishlist',
  });
  expect(
    await screen.findByText('Keyboard Mekanik RGB 75%'),
  ).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /remove/i }));
  await screen.findByText('Keyboard Mekanik RGB 75%');
});

test('notifications page lists unread items and marks all read', async () => {
  server.use(
    http.get(apiUrl('/api/notifications'), () =>
      envelope({
        items: [
          {
            id: 1,
            user_id: 1,
            type: 'order',
            title: 'Order paid',
            message: 'Your order was paid',
            order_id: 99,
            read_at: null,
            created_at: now,
            updated_at: now,
          },
        ],
        next_cursor: '',
        has_more: false,
        unread_count: 1,
      }),
    ),
    http.get(apiUrl('/api/notifications/unread-count'), () =>
      envelope({ unread_count: 1 }),
    ),
  );
  await renderApp(<NotificationsRoute />, {
    user: null,
    path: '/app/notifications',
    url: '/app/notifications',
  });
  expect(await screen.findByText('Order paid')).toBeInTheDocument();
  expect(screen.getByText(/1 unread/i)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /mark all read/i }));
  await screen.findByText(/Order paid/);
});

test.each([
  ['review_received', 'View review', '/app/seller/reviews'],
  ['review_replied', 'View reply', '/products/1#reviews'],
  ['product_removed', 'View product', '/products/1'],
])('the notification %s opens the right page', async (type, text, href) => {
  const item = {
    id: 1,
    user_id: 1,
    type,
    title: 'News',
    message: 'About a product',
    order_id: 0,
    product_id: 1,
    read_at: null,
    created_at: now,
    updated_at: now,
  };
  server.use(
    http.get(apiUrl('/api/notifications'), () =>
      envelope({
        items: [item],
        next_cursor: '',
        has_more: false,
        unread_count: 1,
      }),
    ),
  );
  await renderApp(<NotificationsRoute />, {
    user: null,
    path: '/app/notifications',
    url: '/app/notifications',
  });
  expect(
    await screen.findByRole('link', { name: new RegExp(text) }),
  ).toHaveAttribute('href', href);
});

test('orders page lists orders', async () => {
  server.use(
    http.get(apiUrl('/api/orders'), () =>
      listEnvelope([
        {
          id: 99,
          user_id: 1,
          address_id: 1,
          status: 'paid',
          total: 1498000,
          subtotal: 1498000,
          voucher_id: null,
          voucher_code: 'HEMAT10',
          discount_amount: 0,
          expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
          items: [{ id: 1 }],
          created_at: now,
          updated_at: now,
        },
      ]),
    ),
  );
  await renderApp(<OrdersRoute />, {
    user: null,
    path: '/app/orders',
    url: '/app/orders',
  });
  expect(
    await screen.findByRole('link', { name: /Order #99\s*Paid/ }),
  ).toBeInTheDocument();
});

test('order detail shows items and pay button for pending order', async () => {
  await renderApp(<OrderDetailRoute />, {
    user: null,
    path: '/app/orders/:orderId',
    url: '/app/orders/99',
  });
  expect(await screen.findByText(/Order #99/)).toBeInTheDocument();
  expect(
    screen.getByText(/Keyboard Mekanik RGB 75%.* × 2/),
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /pay now/i })).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: /cancel order/i }),
  ).toBeInTheDocument();
});

test('profile page shows user and sellers followed', async () => {
  server.use(
    http.get(apiUrl('/api/users/1/following'), () =>
      listEnvelope([
        {
          id: 2,
          username: 'siti_rahma',
          name: 'Siti Rahma',
          avatar_url: '',
          bio: '',
          created_at: now,
          updated_at: now,
        },
      ]),
    ),
  );
  await renderApp(<ProfileRoute />, {
    user: null,
    path: '/app/profile',
    url: '/app/profile',
  });
  expect((await screen.findAllByText(/rizky/i)).length).toBeGreaterThan(0);
  expect(
    await screen.findByRole('link', { name: /Siti Rahma/ }),
  ).toHaveAttribute('href', '/shops/2');
});

test('profile rejects a non-image avatar file before upload', async () => {
  await renderApp(<ProfileRoute />, {
    user: null,
    path: '/app/profile',
    url: '/app/profile',
  });
  await screen.findByText(/Upload avatar/);

  const bad = new File(['not an image'], 'notes.txt', { type: 'text/plain' });
  const input = document.getElementById('avatar-upload') as HTMLInputElement;
  // The reason fireEvent is used instead of userEvent.upload is because user-event enforces the input accept attribute before firing change, which would hide the handler's own validation.
  fireEvent.change(input, { target: { files: [bad] } });

  expect(
    await screen.findByText(/Please choose an image file/),
  ).toBeInTheDocument();
});

test('verify email page confirms with token', async () => {
  await renderApp(<VerifyEmailRoute />, {
    user: null,
    path: '/auth/verify-email',
    url: '/auth/verify-email?token=abc123',
  });
  expect(await screen.findByText(/email verified/i)).toBeInTheDocument();
});

test('addresses page edits, sets default, and deletes an address', async () => {
  const localAddresses = [
    {
      id: 1,
      user_id: 1,
      label: 'office',
      recipient_name: 'Rizky Pratama',
      phone: '081234567890',
      province: 'DKI Jakarta',
      city: 'Jakarta',
      district: 'Kebayoran',
      postal_code: '12110',
      detail: 'Jl. X No.1',
      is_default: false,
      created_at: now,
      updated_at: now,
    },
  ];
  server.use(
    http.get(apiUrl('/api/addresses'), () => envelope([...localAddresses])),
    http.put(apiUrl('/api/addresses/:id/default'), ({ params }) => {
      for (const a of localAddresses) a.is_default = a.id === Number(params.id);
      return envelope(localAddresses[0]);
    }),
    http.put(apiUrl('/api/addresses/:id'), async ({ request, params }) => {
      const body = (await request.json()) as Record<string, unknown>;
      const index = localAddresses.findIndex((a) => a.id === Number(params.id));
      if (index >= 0) Object.assign(localAddresses[index], body);
      return envelope(localAddresses[index] ?? localAddresses[0]);
    }),
    http.delete(apiUrl('/api/addresses/:id'), ({ params }) => {
      const index = localAddresses.findIndex((a) => a.id === Number(params.id));
      if (index >= 0) localAddresses.splice(index, 1);
      return envelope('removed');
    }),
  );
  await renderApp(<AddressesRoute />, {
    user: null,
    path: '/app/addresses',
    url: '/app/addresses',
  });
  expect(await screen.findByText(/Rizky Pratama/)).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: /set default/i }));
  expect(await screen.findByText(/· default/)).toBeInTheDocument();

  const edit = screen.getByRole('button', { name: /^edit$/i });
  await userEvent.click(edit);
  const card = edit.parentElement?.parentElement as HTMLElement;
  const detailInput = within(card).getByLabelText(/full address detail/i);
  await userEvent.clear(detailInput);
  await userEvent.type(detailInput, 'Jl. Edited 9');
  await userEvent.click(
    within(card).getByRole('button', { name: /save changes/i }),
  );
  expect(await screen.findByText(/Edited 9/)).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: /^delete$/i }));
  await waitFor(() =>
    expect(screen.queryByText(/Rizky Pratama/)).not.toBeInTheDocument(),
  );
});

test('order detail cancels a pending order', async () => {
  await renderApp(<OrderDetailRoute />, {
    user: null,
    path: '/app/orders/:orderId',
    url: '/app/orders/99',
  });
  expect(await screen.findByText(/Order #99/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /cancel order/i }));
  await userEvent.click(screen.getByRole('button', { name: /yes, cancel/i }));
  expect(await screen.findByText(/Cancelled/)).toBeInTheDocument();
});

test('order detail confirms receipt for a shipped order', async () => {
  let shippedOrderStatus = 'shipped';
  server.use(
    http.post(apiUrl('/api/orders/:id/complete'), () => {
      shippedOrderStatus = 'completed';
      return envelope({ status: 'completed' });
    }),
    http.get(apiUrl('/api/orders/:id'), ({ params }) =>
      envelope({
        id: Number(params.id),
        user_id: 1,
        address_id: 1,
        status: shippedOrderStatus,
        total: 1498000,
        subtotal: 1498000,
        voucher_id: null,
        voucher_code: '',
        discount_amount: 0,
        expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        items: [
          {
            id: 1,
            order_id: Number(params.id),
            variant_id: 10,
            product_id: 1,
            product_name: 'Keyboard Mekanik RGB 75%',
            variant_sku: 'KB-RGB75-BLK',
            unit_price: 749000,
            quantity: 2,
            flash_sale_price: null,
            regular_quantity: 2,
            flash_quantity: 0,
            subtotal: 1498000,
            options: [],
            created_at: now,
            updated_at: now,
          },
        ],
        created_at: now,
        updated_at: now,
      }),
    ),
  );
  await renderApp(<OrderDetailRoute />, {
    user: null,
    path: '/app/orders/:orderId',
    url: '/app/orders/99',
  });
  expect(await screen.findByText(/Order #99/)).toBeInTheDocument();
  expect(
    await screen.findByRole('button', { name: /confirm receipt/i }),
  ).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('button', { name: /confirm receipt/i }),
  );
  await userEvent.click(
    screen.getByRole('button', { name: /yes, i have it/i }),
  );
  await waitFor(() =>
    expect(
      screen.queryByRole('button', { name: /confirm receipt/i }),
    ).not.toBeInTheDocument(),
  );
});

test('a wrong link to an order or a shop says so, and does not offer "Try again"', async () => {
  await renderApp(<OrderDetailRoute />, {
    user: null,
    path: '/app/orders/:orderId',
    url: '/app/orders/424242',
  });
  expect(await screen.findByText('We cannot find this order')).toBeVisible();
  expect(screen.getByRole('link', { name: 'See my orders' })).toBeVisible();
  expect(
    screen.queryByRole('button', { name: /try again/i }),
  ).not.toBeInTheDocument();
});

test('a wrong link to a shop says so', async () => {
  await renderApp(<ShopRoute />, {
    user: null,
    path: '/shops/:sellerId',
    url: '/shops/424242',
  });
  expect(await screen.findByText('We cannot find this shop')).toBeVisible();
  expect(
    screen.queryByRole('button', { name: /try again/i }),
  ).not.toBeInTheDocument();
});

test('an order card counts the units, not the products', async () => {
  const order = [...db.orders.values()][0];
  db.orders.set(order.id, {
    ...order,
    items: [{ ...order.items[0], quantity: 3 }],
  });
  await renderApp(<OrdersRoute />, { user: null });
  expect(await screen.findByText(/3 items/)).toBeVisible();
});

test('a user without a verified email can send the link again', async () => {
  const sent: unknown[] = [];
  server.use(
    http.get(apiUrl('/api/users/_current'), () =>
      envelope({ ...mockUser, email_verified_at: null }),
    ),
    http.post(apiUrl('/api/users/_resend_verification'), async (req) => {
      sent.push(await req.request.json());
      return envelope('ok');
    }),
  );
  await renderApp(<ProfileRoute />, { user: null });
  const button = await screen.findByRole('button', {
    name: 'Send the email again',
  });
  await userEvent.click(button);
  expect(
    await screen.findByText(/open the link that we sent to/i),
  ).toBeVisible();
  expect(sent).toEqual([{ email: mockUser.email }]);
});
