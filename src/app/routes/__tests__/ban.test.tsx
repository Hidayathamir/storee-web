import { delay, http } from 'msw';

import AdminBannedUsersRoute from '@/app/routes/app/admin/banned-users';
import AdminChatReportRoute from '@/app/routes/app/admin/chat-report';
import LoginRoute from '@/app/routes/auth/login';
import ProductDetailRoute from '@/app/routes/product-detail';
import { markSession } from '@/lib/session';
import { db } from '@/testing/mocks/db';
import { apiUrl } from '@/testing/mocks/handlers/shared';
import { server } from '@/testing/mocks/server';
import { renderApp, screen, userEvent } from '@/testing/test-utils';

const product = { path: '/products/:productId', url: '/products/1' };

beforeEach(() => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
  db.users.set(1, { ...db.users.get(1)!, is_admin: true });
  db.users.set(2, {
    ...db.users.get(1)!,
    id: 2,
    username: 'toko',
    name: 'Toko Dua',
    is_admin: false,
  });
  db.products.set(1, {
    ...db.products.get(1)!,
    seller_id: 2,
    seller: { id: 2, username: 'toko', name: 'Toko Dua', avatar_url: '' },
  });
});

test('an admin bans a seller from the product page', async () => {
  await renderApp(<ProductDetailRoute />, product);
  await userEvent.click(
    await screen.findByRole('button', { name: 'Ban seller' }),
  );
  expect(screen.getByRole('dialog')).toHaveTextContent('Toko Dua (@toko)');
  const send = screen.getByRole('button', { name: 'Ban user' });
  await userEvent.click(send);
  expect(await screen.findByText('Required')).toBeInTheDocument();
  expect(db.users.get(2)!.banned_at).toBeUndefined();

  let requests = 0;
  // The reason the answer is slow is because the second click must come before it.
  server.use(
    http.put(apiUrl('/api/users/:id/ban'), async () => {
      requests += 1;
      await delay(200);
    }),
  );
  await userEvent.type(screen.getByLabelText(/reason/i), 'Sells fakes');
  await userEvent.dblClick(send);
  expect(await screen.findByText('User banned')).toBeInTheDocument();
  expect(requests).toBe(1);
  expect(db.users.get(2)!.ban_reason).toBe('Sells fakes');
  expect(await screen.findByText('The seller is banned.')).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Ban seller' }),
  ).not.toBeInTheDocument();
});

test('only an admin sees the ban button, and only for an active product of somebody else', async () => {
  db.users.set(1, { ...db.users.get(1)!, is_admin: false });
  const { unmount } = await renderApp(<ProductDetailRoute />, product);
  await screen.findByRole('link', { name: 'Chat with seller' });
  expect(
    screen.queryByRole('button', { name: 'Ban seller' }),
  ).not.toBeInTheDocument();
  unmount();

  db.users.set(1, { ...db.users.get(1)!, is_admin: true });
  // The reason a draft has no ban button is because the page cannot tell there whether the seller is banned already.
  db.products.set(1, { ...db.products.get(1)!, status: 'draft' });
  const view = await renderApp(<ProductDetailRoute />, product);
  await screen.findByRole('link', { name: 'Chat with seller' });
  expect(
    screen.queryByRole('button', { name: 'Ban seller' }),
  ).not.toBeInTheDocument();
  view.unmount();

  db.products.set(1, { ...db.products.get(1)!, seller_id: 1 });
  await renderApp(<ProductDetailRoute />, product);
  await screen.findByText(/this is your product/i);
  expect(
    screen.queryByRole('button', { name: 'Ban seller' }),
  ).not.toBeInTheDocument();
});

test('an admin bans the reported user', async () => {
  db.chatReports.set(5, {
    id: 5,
    reporter_id: 3,
    reported_id: 2,
    last_chat_id: 2,
    reason: 'fraud',
    note: '',
    resolved_at: null,
    created_at: '2026-01-02T00:00:00Z',
  });
  await renderApp(<AdminChatReportRoute />, {
    path: '/app/admin/chat-reports/:reportId',
    url: '/app/admin/chat-reports/5',
  });
  await userEvent.click(
    await screen.findByRole('button', { name: 'Ban Toko Dua' }),
  );
  await userEvent.type(screen.getByLabelText(/reason/i), 'Fraud');
  await userEvent.click(screen.getByRole('button', { name: 'Ban user' }));
  expect(await screen.findByText('Toko Dua is banned.')).toBeInTheDocument();
});

test('an admin removes a ban', async () => {
  db.users.set(2, {
    ...db.users.get(2)!,
    banned_at: '2026-01-02T00:00:00Z',
    ban_reason: 'Sells fakes',
  });
  db.products.set(1, { ...db.products.get(1)!, status: 'banned' });
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false);
  await renderApp(<AdminBannedUsersRoute />);
  expect(await screen.findByText('Toko Dua (@toko)')).toBeInTheDocument();
  expect(screen.getByText('Sells fakes')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Remove ban' }));
  expect(db.users.get(2)!.banned_at).toBeDefined();

  confirm.mockReturnValueOnce(true);
  await userEvent.click(screen.getByRole('button', { name: 'Remove ban' }));
  expect(await screen.findByText('No banned users')).toBeInTheDocument();
  expect(db.products.get(1)!.status).toBe('active');
  confirm.mockRestore();
});

test('the login shows the reason of the ban', async () => {
  document.cookie = 'access_token=; Max-Age=0';
  db.users.set(2, {
    ...db.users.get(2)!,
    password: 'password1234',
    banned_at: '2026-01-02T00:00:00Z',
    ban_reason: 'Sells fakes',
  });
  await renderApp(<LoginRoute />, { user: null });
  await userEvent.type(await screen.findByLabelText('Username'), 'toko');
  await userEvent.type(screen.getByLabelText('Password'), 'password1234');
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
  expect(
    await screen.findByText('Your account is banned: Sells fakes.'),
  ).toBeInTheDocument();
});
