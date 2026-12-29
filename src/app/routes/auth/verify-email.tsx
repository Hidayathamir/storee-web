import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { AuthLayout } from '@/components/layouts/auth-layout';
import { paths } from '@/config/paths';
import { apiGet } from '@/lib/api-client';

const VerifyEmailRoute = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [state, setState] = useState<'idle' | 'loading' | 'success' | 'error'>(
    token ? 'loading' : 'idle',
  );
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    apiGet<string>('/api/users/_verify_email', { token })
      .then(() => {
        if (!cancelled) {
          setState('success');
          setMessage('Email verified. You can now log in.');
        }
      })
      .catch((e: Error) => {
        if (!cancelled) {
          setState('error');
          setMessage(e.message || 'Verification failed.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <AuthLayout title="Verify email" guestsOnly={false}>
      {state === 'loading' && (
        <p className="text-sm" role="status">
          Verifying…
        </p>
      )}
      {state === 'success' && (
        <p className="text-sm text-green-700 dark:text-green-400" role="status">
          {message}
        </p>
      )}
      {state === 'error' && (
        <p className="text-sm text-destructive" role="alert">
          {message}
        </p>
      )}
      {state === 'idle' && (
        <p className="text-sm" role="alert">
          This link is not complete. Open the link in the email again.
        </p>
      )}
      <div className="mt-4 text-sm">
        <Link
          to={paths.auth.login.getHref()}
          className="inline-flex min-h-11 items-center text-primary underline underline-offset-4 hover:no-underline"
        >
          Go to login
        </Link>
      </div>
    </AuthLayout>
  );
};

export default VerifyEmailRoute;
