import { Link, useSearchParams } from 'react-router';

import { Button } from '@/components/ui/button';
import { Form, Input } from '@/components/ui/form';
import { paths } from '@/config/paths';
import { ApiError } from '@/lib/api-client';
import { useLogin, loginInputSchema } from '@/lib/auth';

type LoginFormProps = {
  onSuccess: () => void;
};

export const LoginForm = ({ onSuccess }: LoginFormProps) => {
  const login = useLogin({ onSuccess });
  const isWrong = login.error instanceof ApiError && login.error.status === 401;
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirectTo');

  return (
    <div>
      <Form
        onSubmit={(values) => {
          login.mutate(values);
        }}
        schema={loginInputSchema}
      >
        {({ register, formState }) => (
          <>
            <Input
              type="text"
              autoComplete="username"
              label="Username"
              error={formState.errors['username']}
              registration={register('username')}
            />
            <Input
              type="password"
              autoComplete="current-password"
              label="Password"
              error={formState.errors['password']}
              registration={register('password')}
            />
            {isWrong && (
              <p role="alert" className="text-sm font-medium text-destructive">
                The username or the password is wrong.
              </p>
            )}
            <div>
              <Button
                isLoading={login.isPending}
                type="submit"
                className="w-full"
              >
                Log in
              </Button>
            </div>
          </>
        )}
      </Form>
      <Link
        to={paths.auth.forgotPassword.getHref()}
        className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4 hover:no-underline"
      >
        Forgot password?
      </Link>
      <p className="mt-2 flex items-center gap-1 border-t pt-3 text-sm">
        New to Storee?
        <Link
          to={paths.auth.register.getHref(redirectTo)}
          className="inline-flex min-h-11 min-w-11 items-center font-medium text-primary underline underline-offset-4 hover:no-underline"
        >
          Register
        </Link>
      </p>
    </div>
  );
};
