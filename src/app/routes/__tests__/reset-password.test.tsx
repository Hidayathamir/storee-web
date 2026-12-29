import ResetPasswordRoute from '@/app/routes/auth/reset-password';
import { renderApp, screen, userEvent } from '@/testing/test-utils';

test('the two passwords must be long enough and equal', async () => {
  await renderApp(<ResetPasswordRoute />, {
    user: null,
    path: '/auth/reset-password',
    url: '/auth/reset-password#token=x',
  });
  await userEvent.type(screen.getByLabelText(/^New password/), 'short');
  await userEvent.type(
    screen.getByLabelText('Repeat the new password'),
    'other',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Save password' }));
  expect(await screen.findByText('At least 12 characters')).toBeInTheDocument();
  await userEvent.clear(screen.getByLabelText(/^New password/));
  await userEvent.type(
    screen.getByLabelText(/^New password/),
    'long-enough-12',
  );
  expect(
    await screen.findByText('The passwords are different'),
  ).toBeInTheDocument();
});

test('a link without a token tells what to do', async () => {
  await renderApp(<ResetPasswordRoute />, {
    user: null,
    path: '/auth/reset-password',
    url: '/auth/reset-password',
  });
  expect(screen.getByRole('alert')).toHaveTextContent('not complete');
});
