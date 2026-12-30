import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MailWarning } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router';
import { z } from 'zod';

import { AuthLayout } from '@/components/layouts/auth-layout';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Form, Input } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';
import { paths } from '@/config/paths';
import { apiPost } from '@/lib/api-client';
import { clearSession } from '@/lib/session';

const schema = z
  .object({
    password: z.string().min(12, 'At least 12 characters').max(100),
    repeat: z.string(),
  })
  .refine((data) => data.password === data.repeat, {
    message: 'The passwords are different',
    path: ['repeat'],
  });

const ResetPasswordRoute = () => {
  const token = new URLSearchParams(useLocation().hash.slice(1)).get('token');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const reset = useMutation({
    mutationFn: ({ password }: z.infer<typeof schema>) =>
      apiPost('/api/users/_reset_password', { token, password }),
    onSuccess: () => {
      // The reason the local session ends is because the server signs the user out on every device.
      clearSession();
      queryClient.clear();
      useNotifications.getState().addNotification({
        type: 'success',
        title: 'Your password is changed. Log in with the new one.',
      });
      navigate(paths.auth.login.getHref(), { replace: true });
    },
  });
  return (
    <AuthLayout title="Choose a new password" guestsOnly={false}>
      {token ? (
        <Form schema={schema} onSubmit={(values) => reset.mutate(values)}>
          {({ register, formState }) => (
            <>
              <Input
                type="password"
                autoComplete="new-password"
                label="New password (min. 12 characters)"
                error={formState.errors.password}
                registration={register('password')}
              />
              <Input
                type="password"
                autoComplete="new-password"
                label="Repeat the new password"
                error={formState.errors.repeat}
                registration={register('repeat')}
              />
              <Button
                type="submit"
                className="w-full"
                isLoading={reset.isPending}
              >
                Save password
              </Button>
            </>
          )}
        </Form>
      ) : (
        <EmptyState
          role="alert"
          icon={MailWarning}
          className="border-0 p-0"
          title="This link is not complete"
          hint="Open the link in the email again."
        />
      )}
      <Link
        to={paths.auth.forgotPassword.getHref()}
        className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4 hover:no-underline"
      >
        Send a new link
      </Link>
    </AuthLayout>
  );
};

export default ResetPasswordRoute;
