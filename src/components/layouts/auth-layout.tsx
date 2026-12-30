import * as React from 'react';
import { useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';

import logo from '@/assets/logo.svg';
import { Head } from '@/components/seo';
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
      <div className="flex min-h-screen flex-col bg-muted/40">
        <header className="bg-primary text-primary-foreground">
          <div className="mx-auto flex h-14 max-w-7xl items-center px-4 sm:h-16">
            <Link
              to={paths.home.getHref()}
              className="flex min-h-11 items-center gap-2"
            >
              <img className="h-9 w-auto" src={logo} alt="" />
              <span className="font-display text-xl font-bold">Storee</span>
            </Link>
          </div>
        </header>
        <main
          id="main-content"
          className="mx-auto w-full max-w-md flex-1 px-4 py-6 sm:py-16"
        >
          <div className="rounded-lg border bg-card p-5 sm:p-8">
            <h1 className="mb-5 font-display text-2xl font-bold">{title}</h1>
            {children}
          </div>
        </main>
      </div>
    </>
  );
};
