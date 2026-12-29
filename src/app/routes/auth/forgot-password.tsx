import { useMutation } from '@tanstack/react-query';
import { MailCheck } from 'lucide-react';
import { Link } from 'react-router';
import { z } from 'zod';

import { AuthLayout } from '@/components/layouts/auth-layout';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Form, Input } from '@/components/ui/form';
import { paths } from '@/config/paths';
import { apiPost } from '@/lib/api-client';

const schema = z.object({
  email: z.string().min(1, 'Required').email('Invalid email').max(255),
});

const ForgotPasswordRoute = () => {
  const send = useMutation({
    mutationFn: (data: z.infer<typeof schema>) =>
      apiPost('/api/users/_forgot_password', data),
  });
  return (
    <AuthLayout title="Forgot password" guestsOnly={false}>
      {send.isSuccess ? (
        <EmptyState
          role="status"
          tone="good"
          icon={MailCheck}
          className="border-0 p-0"
          title="Look in your mailbox"
          hint={`If an account uses ${send.variables.email}, you get an email with a link in a moment. The link works for one hour. Look in the spam folder too.`}
        />
      ) : (
        <Form schema={schema} onSubmit={(values) => send.mutate(values)}>
          {({ register, formState }) => (
            <>
              <Input
                type="email"
                autoComplete="email"
                label="Email address of your account"
                error={formState.errors.email}
                registration={register('email')}
              />
              <Button
                type="submit"
                className="w-full"
                isLoading={send.isPending}
              >
                Send the link
              </Button>
            </>
          )}
        </Form>
      )}
      <Link
        to={paths.auth.login.getHref()}
        className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4 hover:no-underline"
      >
        Back to log in
      </Link>
    </AuthLayout>
  );
};

export default ForgotPasswordRoute;
