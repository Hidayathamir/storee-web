import { Link, useSearchParams } from 'react-router';

import { Button } from '@/components/ui/button';
import { Form, Input } from '@/components/ui/form';
import { paths } from '@/config/paths';
import { useRegister, registerInputSchema } from '@/lib/auth';

type RegisterFormProps = {
  onSuccess: () => void;
};

export const RegisterForm = ({ onSuccess }: RegisterFormProps) => {
  const registering = useRegister({ onSuccess });
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirectTo');
  return (
    <div>
      <Form
        onSubmit={(values) => {
          registering.mutate(values);
        }}
        schema={registerInputSchema}
      >
        {({ register, formState }) => (
          <>
            <Input
              type="text"
              autoComplete="name"
              label="Full Name"
              error={formState.errors['name']}
              registration={register('name')}
            />
            <Input
              type="text"
              autoComplete="username"
              label="Username"
              error={formState.errors['username']}
              registration={register('username')}
            />
            <Input
              type="email"
              autoComplete="email"
              label="Email Address"
              error={formState.errors['email']}
              registration={register('email')}
            />
            <Input
              type="password"
              autoComplete="new-password"
              label="Password (min. 12 characters)"
              error={formState.errors['password']}
              registration={register('password')}
            />
            <div>
              <Button
                isLoading={registering.isPending}
                type="submit"
                className="w-full"
              >
                Register
              </Button>
            </div>
          </>
        )}
      </Form>
      <p className="mt-4 flex items-center gap-1 border-t pt-3 text-sm">
        You have an account?
        <Link
          to={paths.auth.login.getHref(redirectTo)}
          className="inline-flex min-h-11 min-w-11 items-center font-medium text-primary underline underline-offset-4 hover:no-underline"
        >
          Log in
        </Link>
      </p>
    </div>
  );
};
