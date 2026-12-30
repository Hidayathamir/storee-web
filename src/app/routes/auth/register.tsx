import { useNavigate, useSearchParams } from 'react-router';

import { AuthLayout } from '@/components/layouts/auth-layout';
import { RegisterForm } from '@/features/auth/components/register-form';
import { ResumeNote } from '@/features/auth/components/resume-note';
import { safeRedirect } from '@/utils/safe-redirect';

const RegisterRoute = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = safeRedirect(searchParams.get('redirectTo'));

  return (
    <AuthLayout title="Register your account">
      <ResumeNote redirectTo={redirectTo} />
      <RegisterForm
        onSuccess={() => {
          navigate(redirectTo, {
            replace: true,
          });
        }}
      />
    </AuthLayout>
  );
};

export default RegisterRoute;
