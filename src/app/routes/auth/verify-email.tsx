import { MailCheck, MailWarning } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { AuthLayout } from '@/components/layouts/auth-layout';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { paths } from '@/config/paths';
import { apiGet } from '@/lib/api-client';
import { cn } from '@/utils/cn';

const VerifyEmailRoute = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [state, setState] = useState<'idle' | 'loading' | 'success' | 'error'>(
    token ? 'loading' : 'idle',
  );

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    apiGet<string>('/api/users/_verify_email', { token })
      .then(() => {
        if (!cancelled) {
          setState('success');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState('error');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <AuthLayout title="Verify email" guestsOnly={false}>
      {state === 'loading' && (
        <EmptyState
          role="status"
          icon={MailCheck}
          className="border-0 p-0"
          title="Checking your link…"
        />
      )}
      {state === 'success' && (
        <EmptyState
          role="status"
          tone="good"
          icon={MailCheck}
          className="border-0 p-0"
          title="Email verified"
          hint="You can now log in and buy."
        />
      )}
      {state === 'error' && (
        <EmptyState
          role="alert"
          tone="bad"
          icon={MailWarning}
          className="border-0 p-0"
          title="This link does not work"
          hint="The link is old or wrong. Log in to use your account."
        />
      )}
      {state === 'idle' && (
        <EmptyState
          role="alert"
          icon={MailWarning}
          className="border-0 p-0"
          title="This link is not complete"
          hint="Open the link in the email again."
        />
      )}
      {state !== 'loading' && (
        <Link
          to={paths.auth.login.getHref()}
          className={cn(buttonVariants(), 'mt-5 w-full')}
        >
          Go to login
        </Link>
      )}
    </AuthLayout>
  );
};

export default VerifyEmailRoute;
