import { useNavigate, useSearchParams } from 'react-router';

import { AuthLayout } from '@/components/layouts/auth-layout';
import { LoginForm } from '@/features/auth/components/login-form';
import { ResumeNote } from '@/features/auth/components/resume-note';
import { safeRedirect } from '@/utils/safe-redirect';

const LoginRoute = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = safeRedirect(searchParams.get('redirectTo'));
  return (
    <AuthLayout title="Log in">
      <ResumeNote redirectTo={redirectTo} />
      <LoginForm
        onSuccess={() => {
          navigate(redirectTo, {
            replace: true,
          });
        }}
      />
    </AuthLayout>
  );
};

export default LoginRoute;
