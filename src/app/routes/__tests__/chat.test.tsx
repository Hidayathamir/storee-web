import { useQueryClient } from '@tanstack/react-query';
import { delay, http } from 'msw';
import { useLocation } from 'react-router';

import ChatThreadRoute from '@/app/routes/app/account/chat-thread';
import ChatsRoute from '@/app/routes/app/account/chats';
import AdminChatReportRoute from '@/app/routes/app/admin/chat-report';
import AdminChatReportsRoute from '@/app/routes/app/admin/chat-reports';
import OrderDetailRoute from '@/app/routes/app/store/order-detail';
import ProductDetailRoute from '@/app/routes/product-detail';
import { DashboardLayout } from '@/components/layouts/dashboard-layout';
import { useNotifications } from '@/components/ui/notifications';
import { ProtectedRoute } from '@/lib/auth';
import { clearSession, markSession } from '@/lib/session';
import { db } from '@/testing/mocks/db';
import {
  apiUrl,
  envelope,
  errorEnvelope,
} from '@/testing/mocks/handlers/shared';
import { server } from '@/testing/mocks/server';
import {
  renderApp,
  screen,
  userEvent,
  waitFor,
  within,
} from '@/testing/test-utils';

vi.mock('@/utils/shrink-photo', () => ({
  shrinkPhoto: vi.fn(async (file: File) => {
    if (file.type !== 'image/png') throw new Error('no photo');
    return new Blob(['small'], { type: 'image/jpeg' });
  }),
}));

const thread = { path: '/app/chats/:userId', url: '/app/chats/2' };
const say = (
  id: number,
  from: number,
  to: number,
  content: string,
  product_id: number | null = null,
) =>
  db.chats.set(id, {
    id,
    sender_id: from,
    recipient_id: to,
    content,
    client_message_id: String(id),
    product_id,
    product: null,
    has_photo: false,
    read_at: null,
    created_at: '2026-01-01T00:00:00Z',
  });

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:photo');
  URL.revokeObjectURL = vi.fn();
  document.cookie = 'access_token=test-jwt-token';
  markSession();
  db.users.set(2, {
    ...db.users.get(1)!,
    id: 2,
    username: 'toko',
    name: 'Toko Dua',
  });
  db.products.set(1, {
    ...db.products.get(1)!,
    seller_id: 2,
    seller: { id: 2, username: 'toko', name: 'Toko Dua', avatar_url: '' },
  });
});

test('the list shows the last message and the number of new ones', async () => {
  say(1, 1, 2, 'Ready?');
  say(2, 2, 1, 'Yes');
  say(3, 2, 1, 'Two left');
  await renderApp(<ChatsRoute />);
  const link = await screen.findByRole('link', { name: /toko dua/i });
  expect(link).toHaveTextContent('Two left');
  expect(link).toHaveTextContent('2 new');
  expect(link).toHaveAttribute('href', '/app/chats/2');
});

test('an open chat shows the messages in order and marks them read', async () => {
  say(1, 1, 2, 'Ready?');
  say(2, 2, 1, 'Yes');
  await renderApp(<ChatThreadRoute />, thread);
  const log = await screen.findByRole('log', { name: /messages/i });
  expect(log).toHaveTextContent(/Ready\?.*Yes/);
  await waitFor(() => expect(db.chats.get(2)!.read_at).not.toBeNull());
  expect(db.chats.get(1)!.read_at).toBeNull();
});

test('a message is not read while the page is hidden', async () => {
  const state = vi
    .spyOn(document, 'visibilityState', 'get')
    .mockReturnValue('hidden');
  say(1, 2, 1, 'Hello');
  await renderApp(<ChatThreadRoute />, thread);
  expect(await screen.findByText('Hello')).toBeInTheDocument();
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(db.chats.get(1)!.read_at).toBeNull();
  state.mockRestore();
  document.dispatchEvent(new Event('visibilitychange'));
  await waitFor(() => expect(db.chats.get(1)!.read_at).not.toBeNull());
});

test('a failed "read" is sent again', async () => {
  say(1, 2, 1, 'Hello');
  let failed = 0;
  server.use(
    http.put(
      apiUrl('/api/chats/:userId/read'),
      () => {
        failed++;
        return errorEnvelope('server error', 500);
      },
      { once: true },
    ),
  );
  await renderApp(<ChatThreadRoute />, thread);
  await waitFor(() => expect(failed).toBe(1));
  await waitFor(() => expect(db.chats.get(1)!.read_at).not.toBeNull(), {
    timeout: 6000,
  });
}, 10_000);

test('older messages load on request', async () => {
  for (let id = 1; id <= 35; id++) say(id, 1, 2, `message ${id}.`);
  await renderApp(<ChatThreadRoute />, thread);
  expect(await screen.findByText(/message 35\./)).toBeInTheDocument();
  expect(screen.queryByText(/message 1\./)).not.toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('button', { name: /older messages/i }),
  );
  expect(await screen.findByText(/message 1\./)).toBeInTheDocument();
  expect(screen.getAllByText(/message \d+\./)).toHaveLength(35);
});

test('a message that failed is sent again with the same id', async () => {
  const ids: string[] = [];
  server.use(
    http.post(
      apiUrl('/api/chats'),
      async ({ request }) => {
        const body = (await request.json()) as { client_message_id: string };
        ids.push(body.client_message_id);
        return errorEnvelope('server error', 500);
      },
      { once: true },
    ),
  );
  await renderApp(<ChatThreadRoute />, thread);
  const box = await screen.findByLabelText('Message');
  const send = screen.getByRole('button', { name: /send/i });
  expect(send).toBeDisabled();
  await userEvent.type(box, 'Is it in stock?');
  await userEvent.click(send);
  await screen.findByText('Storee has a problem. Try again in a moment.');
  expect(box).toHaveValue('Is it in stock?');

  await userEvent.type(box, '{Enter}');
  const log = screen.getByRole('log');
  await waitFor(() => expect(log).toHaveTextContent('Is it in stock?'));
  expect(box).toHaveValue('');
  expect([...db.chats.values()].map((c) => c.client_message_id)).toEqual(ids);

  await userEvent.type(box, 'Is it in stock?{Enter}');
  await waitFor(() => expect(db.chats.size).toBe(2));
});

test('the product page links to the chat with its seller', async () => {
  const page = { path: '/products/:productId', url: '/products/1' };
  await renderApp(<ProductDetailRoute />, page);
  expect(
    await screen.findByRole('link', { name: /chat with seller/i }),
  ).toHaveAttribute('href', '/app/chats/2?product=1');
});

test('your own product has no chat link', async () => {
  db.products.set(1, { ...db.products.get(1)!, seller_id: 1 });
  const page = { path: '/products/:productId', url: '/products/1' };
  await renderApp(<ProductDetailRoute />, page);
  expect(await screen.findByText(/this is your product/i)).toBeInTheDocument();
  expect(
    screen.queryByRole('link', { name: /chat with seller/i }),
  ).not.toBeInTheDocument();
});

test.each([
  { buyer: 1, seller: 2, name: 'Chat with seller', about: '?product=1' },
  { buyer: 2, seller: 1, name: 'Chat with buyer', about: '' },
])('an order page has "$name"', async ({ buyer, seller, name, about }) => {
  db.orders.set(99, {
    ...db.orders.get(99)!,
    user_id: buyer,
    seller_id: seller,
  });
  await renderApp(<OrderDetailRoute />, {
    path: '/app/orders/:orderId',
    url: '/app/orders/99',
  });
  expect(await screen.findByRole('link', { name })).toHaveAttribute(
    'href',
    `/app/chats/2${about}`,
  );
});

test('the menu counts new messages, and signing out forgets them', async () => {
  say(1, 2, 1, 'Hello');
  const cachedChats = vi.fn();
  const Probe = () => {
    const client = useQueryClient();
    cachedChats.mockImplementation(
      () => client.getQueriesData({ queryKey: ['chats'] }).length,
    );
    return null;
  };
  const Page = () =>
    useLocation().pathname.startsWith('/auth') ? (
      <Probe />
    ) : (
      <DashboardLayout>
        <Probe />
      </DashboardLayout>
    );
  await renderApp(<Page />);
  expect(await screen.findByRole('link', { name: 'Chat 1' })).toHaveAttribute(
    'href',
    '/app/chats',
  );
  expect(cachedChats()).toBe(1);
  await userEvent.click(
    screen.getByRole('button', { name: /open user menu/i }),
  );
  await userEvent.click(
    await screen.findByRole('menuitem', { name: /log out/i }),
  );
  await waitFor(() => expect(cachedChats()).toBe(0));
});

test('the same error shows only once', () => {
  const store = useNotifications.getState();
  const error = { type: 'error' as const, title: 'Error', message: 'offline' };
  store.addNotification(error);
  store.addNotification(error);
  store.addNotification({ ...error, message: 'other' });
  expect(
    useNotifications.getState().notifications.map((n) => n.message),
  ).toEqual(['offline', 'other']);
});

test('the first message carries the product, and the next one does not', async () => {
  await renderApp(<ChatThreadRoute />, {
    ...thread,
    url: '/app/chats/2?product=1',
  });
  await screen.findByRole('button', { name: /remove product/i });
  const box = screen.getByLabelText('Message');
  await userEvent.type(box, 'Is it loud?{Enter}');
  const log = screen.getByRole('log');
  const card = await within(log).findByRole('link', { name: /keyboard/i });
  expect(card).toHaveAttribute('href', '/products/1');
  expect(card).toHaveTextContent(/749\.000/);
  expect(
    screen.queryByRole('button', { name: /remove product/i }),
  ).not.toBeInTheDocument();
  await userEvent.type(box, 'Hello?{Enter}');
  await waitFor(() => expect(db.chats.size).toBe(2));
  expect([...db.chats.values()].map((c) => c.product_id)).toEqual([1, null]);
});

test('the buyer can remove the product', async () => {
  await renderApp(<ChatThreadRoute />, {
    ...thread,
    url: '/app/chats/2?product=1',
  });
  await userEvent.click(
    await screen.findByRole('button', { name: /remove product/i }),
  );
  expect(screen.getByLabelText('Message')).toHaveFocus();
  await userEvent.type(screen.getByLabelText('Message'), 'Hello{Enter}');
  await waitFor(() => expect(db.chats.size).toBe(1));
  expect([...db.chats.values()][0].product_id).toBeNull();
});

test('a product of another shop is not attached', async () => {
  db.products.set(1, { ...db.products.get(1)!, seller_id: 3 });
  db.products.set(5, { ...db.products.get(1)!, id: 5, seller_id: 2 });
  await renderApp(<ChatThreadRoute />, {
    ...thread,
    url: '/app/chats/2?product=1',
  });
  await userEvent.type(await screen.findByLabelText('Message'), 'Hi{Enter}');
  await waitFor(() => expect(db.chats.size).toBe(1));
  expect([...db.chats.values()][0].product_id).toBeNull();
});

test('a product that is not for sale any more has no card', async () => {
  say(1, 1, 2, 'Is it loud?', 1);
  db.products.set(1, { ...db.products.get(1)!, status: 'draft' });
  await renderApp(<ChatThreadRoute />, thread);
  expect(await screen.findByText(/not for sale any more/i)).toBeInTheDocument();
  expect(
    screen.queryByRole('link', { name: /keyboard/i }),
  ).not.toBeInTheDocument();
});

test('a message waits until its product is loaded', async () => {
  server.use(
    http.get(apiUrl('/api/products/:id'), async () => {
      await delay(400);
      return envelope(db.products.get(1)!);
    }),
  );
  await renderApp(<ChatThreadRoute />, {
    ...thread,
    url: '/app/chats/2?product=1',
  });
  const box = await screen.findByLabelText('Message');
  await userEvent.type(box, 'Hi{Enter}');
  expect(screen.getByRole('button', { name: /send/i })).toBeDisabled();
  await screen.findByRole('button', { name: /remove product/i });
  await userEvent.type(box, '{Enter}');
  await waitFor(() => expect(db.chats.size).toBe(1));
  expect([...db.chats.values()][0].product_id).toBe(1);
});

test('a guest comes back to the same chat and product after the login', async () => {
  document.cookie = 'access_token=; max-age=0';
  clearSession();
  const Page = () => {
    const { pathname, search } = useLocation();
    return pathname.startsWith('/auth') ? (
      <p>{new URLSearchParams(search).get('redirectTo')}</p>
    ) : (
      <ProtectedRoute>secret</ProtectedRoute>
    );
  };
  await renderApp(<Page />, { url: '/app/chats/2?product=1' });
  expect(await screen.findByText('/app/chats/2?product=1')).toBeInTheDocument();
});

test('a photo is shown first, and a failed one is sent again with the same id', async () => {
  // The reason the form is watched here is because this test browser cannot send a file; e2e/live/chat.spec.ts sends a real one.
  const append = vi.spyOn(FormData.prototype, 'append');
  const upload = apiUrl('/api/chats/:userId/photos');
  server.use(
    http.post(upload, () => errorEnvelope('photo failed', 500), { once: true }),
    http.post(upload, () => {
      say(1, 1, 2, '');
      db.chats.get(1)!.has_photo = true;
      return envelope(db.chats.get(1));
    }),
  );
  await renderApp(<ChatThreadRoute />, thread);
  const input = await screen.findByLabelText('Photo file');
  const file = new File(['big'], 'lamp.png', { type: 'image/png' });
  await userEvent.upload(input, file);
  const send = await screen.findByRole('button', { name: 'Send photo' });
  expect(db.chats.size).toBe(0);
  await userEvent.click(send);
  await screen.findByText('Storee has a problem. Try again in a moment.');
  await userEvent.click(screen.getByRole('button', { name: 'Send photo' }));

  const image = await screen.findByRole('img', { name: 'Sent by you' });
  expect(image).toHaveAttribute('src', apiUrl('/api/chats/photos/1'));
  const ids = append.mock.calls
    .filter(([name]) => name === 'client_message_id')
    .map(([, id]) => id);
  expect(ids).toEqual([expect.any(String), ids[0]]);
  append.mockRestore();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:photo');
});

test('a closed preview sends nothing', async () => {
  await renderApp(<ChatThreadRoute />, thread);
  const file = new File(['big'], 'lamp.png', { type: 'image/png' });
  await userEvent.upload(await screen.findByLabelText('Photo file'), file);
  await userEvent.click(await screen.findByRole('button', { name: 'Close' }));
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  );
  expect(db.chats.size).toBe(0);
  expect(screen.getByRole('button', { name: 'Add photo' })).toHaveFocus();
});

test('a file that is not a photo is refused', async () => {
  await renderApp(<ChatThreadRoute />, thread);
  const file = new File(['x'], 'notes.jpg', { type: 'image/jpeg' });
  await userEvent.upload(await screen.findByLabelText('Photo file'), file);
  expect(
    await screen.findByText('This file is not a photo.'),
  ).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('the list says that the last message is a photo', async () => {
  say(1, 2, 1, '');
  db.chats.get(1)!.has_photo = true;
  await renderApp(<ChatsRoute />);
  expect(
    await screen.findByRole('link', { name: /toko dua/i }),
  ).toHaveTextContent('Photo');
});

test('a blocked user gets no message form until you unblock', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false);
  await renderApp(<ChatThreadRoute />, thread);
  await userEvent.type(await screen.findByLabelText('Message'), 'My draft');
  await userEvent.click(await screen.findByRole('button', { name: 'Block' }));
  expect(db.chatBlocks.size).toBe(0);

  confirm.mockReturnValueOnce(true);
  await userEvent.click(screen.getByRole('button', { name: 'Block' }));
  expect(await screen.findByText(/you blocked toko dua/i)).toBeInTheDocument();
  expect(screen.getByLabelText('Message')).not.toBeVisible();
  expect([...db.chatBlocks.keys()]).toEqual(['1:2']);

  await userEvent.click(screen.getByRole('button', { name: 'Unblock' }));
  await waitFor(() => expect(screen.getByLabelText('Message')).toBeVisible());
  expect(screen.getByLabelText('Message')).toHaveValue('My draft');
  expect(db.chatBlocks.size).toBe(0);
  expect(confirm).toHaveBeenCalledTimes(2);
  confirm.mockRestore();
});

test('a user reports a chat once', async () => {
  say(1, 2, 1, 'Send me your password');
  await renderApp(<ChatThreadRoute />, thread);
  await userEvent.click(await screen.findByRole('button', { name: 'Report' }));
  const send = () =>
    userEvent.click(screen.getByRole('button', { name: 'Send report' }));
  await send();
  expect(await screen.findByText('Required')).toBeInTheDocument();
  expect(db.chatReports.size).toBe(0);

  await userEvent.selectOptions(screen.getByLabelText('Reason'), 'fraud');
  await userEvent.type(screen.getByLabelText(/what happened/i), 'Not a shop');
  let requests = 0;
  // The reason the answer is slow is because the second click must come before it.
  server.use(
    http.post(apiUrl('/api/chats/:userId/reports'), async () => {
      requests += 1;
      await delay(200);
    }),
  );
  await userEvent.dblClick(screen.getByRole('button', { name: 'Send report' }));
  expect(await screen.findByText('Report sent')).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(requests).toBe(1);
  expect([...db.chatReports.values()]).toMatchObject([
    { reporter_id: 1, reported_id: 2, reason: 'fraud', note: 'Not a shop' },
  ]);

  await userEvent.click(screen.getByRole('button', { name: 'Report' }));
  await userEvent.selectOptions(screen.getByLabelText('Reason'), 'spam');
  await send();
  expect(
    await screen.findByText('You reported this user already.'),
  ).toBeInTheDocument();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

describe('admin', () => {
  beforeEach(() => {
    db.users.set(1, { ...db.users.get(1)!, is_admin: true });
    db.users.set(3, {
      ...db.users.get(2)!,
      id: 3,
      name: 'Budi',
      username: 'budi',
    });
    say(1, 3, 2, 'Hello');
    say(2, 2, 3, '');
    db.chats.get(2)!.has_photo = true;
    say(3, 2, 3, 'Written after the report');
    db.chatReports.set(5, {
      id: 5,
      reporter_id: 3,
      reported_id: 2,
      last_chat_id: 2,
      reason: 'abuse',
      note: 'Rude photo',
      resolved_at: null,
      created_at: '2026-01-02T00:00:00Z',
    });
  });

  test('the list shows open and resolved reports', async () => {
    await renderApp(<AdminChatReportsRoute />);
    const link = await screen.findByRole('link', { name: /toko dua/i });
    expect(link).toHaveTextContent('Insults or threats: Toko Dua (@toko)');
    expect(screen.getByRole('listitem')).toHaveTextContent(
      'Reported by Budi (@budi)',
    );
    expect(link).toHaveAttribute('href', '/app/admin/chat-reports/5');
    await userEvent.click(screen.getByRole('button', { name: 'Resolved' }));
    expect(await screen.findByText('No resolved reports')).toBeInTheDocument();
  });

  test('a report shows its messages, and the admin resolves it', async () => {
    await renderApp(<AdminChatReportRoute />, {
      path: '/app/admin/chat-reports/:reportId',
      url: '/app/admin/chat-reports/5',
    });
    const messages = await screen.findByRole('region', {
      name: 'Reported messages',
    });
    expect(messages).toHaveTextContent('Budi: Hello');
    expect(messages).not.toHaveTextContent('after the report');
    expect(
      within(messages).getByRole('img', { name: 'Sent by Toko Dua' }),
    ).toHaveAttribute('src', apiUrl('/api/chats/_reports/5/photos/2'));
    await userEvent.click(
      screen.getByRole('button', { name: 'Mark as resolved' }),
    );
    expect(await screen.findByText(/resolved on/i)).toHaveFocus();
    expect(db.chatReports.get(5)!.resolved_at).not.toBeNull();
  });
});
