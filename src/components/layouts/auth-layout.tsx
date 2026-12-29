import * as React from 'react';
import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import logo from '@/assets/logo.svg';
import { Head } from '@/components/seo';
import { Link } from '@/components/ui/link';
import { paths } from '@/config/paths';
import { useUser } from '@/lib/auth';
import { safeRedirect } from '@/utils/safe-redirect';

type LayoutProps = {
  children: React.ReactNode;
  title: string;
  // The reason a page can stay open for a signed-in user is because an emailed link must work on every device.
  guestsOnly?: boolean;
};

export const AuthLayout = ({
  children,
  title,
  guestsOnly = true,
}: LayoutProps) => {
  const user = useUser();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirectTo');

  const navigate = useNavigate();

  useEffect(() => {
    if (guestsOnly && user.data) {
      navigate(safeRedirect(redirectTo, paths.app.dashboard.getHref()), {
        replace: true,
      });
    }
  }, [guestsOnly, user.data, navigate, redirectTo]);

  return (
    <>
      <Head title={title} />
      <div className="flex min-h-screen flex-col justify-center bg-muted/40 py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="flex justify-center">
            <Link className="flex items-center" to={paths.home.getHref()}>
              <img className="h-24 w-auto" src={logo} alt="Storee" />
            </Link>
          </div>

          <h2 className="mt-3 text-center text-3xl font-extrabold text-foreground">
            {title}
          </h2>
        </div>

        <main
          id="main-content"
          className="mt-8 sm:mx-auto sm:w-full sm:max-w-md"
        >
          <div className="bg-card px-4 py-8 shadow sm:rounded-lg sm:px-10">
            {children}
          </div>
        </main>
      </div>
    </>
  );
};
