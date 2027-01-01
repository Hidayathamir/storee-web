import { http, HttpResponse } from 'msw';

import { hasSession } from '@/lib/session';
import { server } from '@/testing/mocks/server';
import { renderApp, screen, userEvent, waitFor } from '@/testing/test-utils';

import { LoginForm } from '../login-form';
import { RegisterForm } from '../register-form';

test('login with valid username/password calls onSuccess and marks session', async () => {
  const onSuccess = vi.fn();
  await renderApp(<LoginForm onSuccess={onSuccess} />, { user: null });

  await userEvent.type(screen.getByLabelText(/username/i), 'rizky_pratama');
  await userEvent.type(screen.getByLabelText(/password/i), 'password1234');
  await userEvent.click(screen.getByRole('button', { name: /log in/i }));

  await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
  expect(hasSession()).toBe(true);
});

test('login with wrong password does not call onSuccess', async () => {
  const onSuccess = vi.fn();
  await renderApp(<LoginForm onSuccess={onSuccess} />, { user: null });

  await userEvent.type(screen.getByLabelText(/username/i), 'rizky_pratama');
  await userEvent.type(screen.getByLabelText(/password/i), 'wrongpassword');
  await userEvent.click(screen.getByRole('button', { name: /log in/i }));

  await screen.findByText(/password is wrong/i);
  expect(onSuccess).not.toHaveBeenCalled();
});

test('a blocked login says how long to wait', async () => {
  let wait = 45;
  server.use(
    http.post('*/api/users/_login', () =>
      HttpResponse.json(
        { error_message: 'too many login attempts, try again later' },
        { status: 429, headers: { 'Retry-After': String(wait--) } },
      ),
    ),
  );
  const onSuccess = vi.fn();
  await renderApp(<LoginForm onSuccess={onSuccess} />, { user: null });
  await userEvent.type(screen.getByLabelText(/username/i), 'rizky_pratama');
  await userEvent.type(screen.getByLabelText(/password/i), 'password1234');
  await userEvent.click(screen.getByRole('button', { name: /log in/i }));
  await screen.findByText('Too many tries. Try again in 45 seconds.');
  await userEvent.click(screen.getByRole('button', { name: /log in/i }));
  await screen.findByText('Too many tries. Try again in 44 seconds.');
  expect(screen.getAllByText(/too many tries/i)).toHaveLength(1);
  expect(onSuccess).not.toHaveBeenCalled();
});

test('register calls onSuccess after auto-login', async () => {
  const onSuccess = vi.fn();
  await renderApp(<RegisterForm onSuccess={onSuccess} />, { user: null });

  await userEvent.type(screen.getByLabelText(/full name/i), 'Rizky Pratama');
  await userEvent.type(screen.getByLabelText(/username/i), 'rizky_pratama');
  await userEvent.type(
    screen.getByLabelText(/email address/i),
    'rizky.pratama@gmail.com',
  );
  await userEvent.type(screen.getByLabelText(/password/i), 'password1234');
  await userEvent.click(screen.getByRole('button', { name: /register/i }));

  await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
});

test('register rejects short password client-side', async () => {
  const onSuccess = vi.fn();
  await renderApp(<RegisterForm onSuccess={onSuccess} />, { user: null });

  await userEvent.type(screen.getByLabelText(/full name/i), 'Rizky Pratama');
  await userEvent.type(screen.getByLabelText(/username/i), 'rizky_pratama');
  await userEvent.type(
    screen.getByLabelText(/email address/i),
    'rizky.pratama@gmail.com',
  );
  await userEvent.type(screen.getByLabelText(/password/i), 'short');
  await userEvent.click(screen.getByRole('button', { name: /register/i }));

  await screen.findByText(/at least 12 characters/i);
  expect(onSuccess).not.toHaveBeenCalled();
});

test('register refuses a username that does not work in "@name"', async () => {
  const onSuccess = vi.fn();
  await renderApp(<RegisterForm onSuccess={onSuccess} />, { user: null });
  const field = screen.getByLabelText(/username/i);
  await userEvent.type(field, 'Rani Buyer');
  await userEvent.click(screen.getByRole('button', { name: /register/i }));
  expect(await screen.findByText(/no spaces/i)).toBeVisible();
  await userEvent.clear(field);
  await userEvent.type(field, 'rani_b.99');
  await waitFor(() =>
    expect(screen.queryByText(/no spaces/i)).not.toBeInTheDocument(),
  );
  expect(onSuccess).not.toHaveBeenCalled();
});
