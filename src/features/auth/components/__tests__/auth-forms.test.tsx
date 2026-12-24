import { getToken, setToken } from '@/lib/token';
import { renderApp, screen, userEvent, waitFor } from '@/testing/test-utils';

import { LoginForm } from '../login-form';
import { RegisterForm } from '../register-form';

test('login with valid username/password calls onSuccess and stores token', async () => {
  const onSuccess = vi.fn();
  await renderApp(<LoginForm onSuccess={onSuccess} />, { user: null });

  await userEvent.type(screen.getByLabelText(/username/i), 'jane');
  await userEvent.type(screen.getByLabelText(/password/i), 'password12345');
  await userEvent.click(screen.getByRole('button', { name: /log in/i }));

  await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
  expect(getToken()).toBe('test-jwt-token');
});

test('login with wrong password does not call onSuccess', async () => {
  const onSuccess = vi.fn();
  await renderApp(<LoginForm onSuccess={onSuccess} />, { user: null });

  await userEvent.type(screen.getByLabelText(/username/i), 'jane');
  await userEvent.type(screen.getByLabelText(/password/i), 'wrongpassword');
  await userEvent.click(screen.getByRole('button', { name: /log in/i }));

  // error toast from api-client should appear; onSuccess must not fire
  await screen.findByText(/invalid credentials/i);
  expect(onSuccess).not.toHaveBeenCalled();
});

test('register calls onSuccess after auto-login', async () => {
  const onSuccess = vi.fn();
  await renderApp(<RegisterForm onSuccess={onSuccess} />, { user: null });

  await userEvent.type(screen.getByLabelText(/full name/i), 'Jane Doe');
  await userEvent.type(screen.getByLabelText(/username/i), 'jane');
  await userEvent.type(
    screen.getByLabelText(/email address/i),
    'jane@example.com',
  );
  await userEvent.type(screen.getByLabelText(/password/i), 'password12345');
  await userEvent.click(screen.getByRole('button', { name: /register/i }));

  await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
});

test('register rejects short password client-side', async () => {
  const onSuccess = vi.fn();
  await renderApp(<RegisterForm onSuccess={onSuccess} />, { user: null });

  await userEvent.type(screen.getByLabelText(/full name/i), 'Jane Doe');
  await userEvent.type(screen.getByLabelText(/username/i), 'jane');
  await userEvent.type(
    screen.getByLabelText(/email address/i),
    'jane@example.com',
  );
  await userEvent.type(screen.getByLabelText(/password/i), 'short');
  await userEvent.click(screen.getByRole('button', { name: /register/i }));

  await screen.findByText(/at least 12 characters/i);
  expect(onSuccess).not.toHaveBeenCalled();
});

// keep token helper referenced so tree-shaken import stays honest
void setToken;
