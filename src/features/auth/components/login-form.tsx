import { Link, useSearchParams } from 'react-router';

import { Button } from '@/components/ui/button';
import { Form, Input } from '@/components/ui/form';
import { paths } from '@/config/paths';
import { useLogin, loginInputSchema } from '@/lib/auth';

type LoginFormProps = {
  onSuccess: () => void;
};

export const LoginForm = ({ onSuccess }: LoginFormProps) => {
  const login = useLogin({ onSuccess });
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
      <div className="mt-2">
        <div className="flex items-center justify-between text-sm">
          <Link
            to={paths.auth.forgotPassword.getHref()}
            className="inline-flex min-h-11 items-center font-medium text-primary hover:text-primary"
          >
            Forgot password?
          </Link>
          <Link
            to={paths.auth.register.getHref(redirectTo)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center font-medium text-primary hover:text-primary"
          >
            Register
          </Link>
        </div>
      </div>
    </div>
  );
};
