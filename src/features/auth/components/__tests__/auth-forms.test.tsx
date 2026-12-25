import { hasSession } from '@/lib/session';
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

  await screen.findByText(/invalid credentials/i);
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
