import * as React from 'react';
import { Link } from 'react-router';

import { paths } from '@/config/paths';
import { useLoggedIn } from '@/lib/auth';
import { cn } from '@/utils/cn';

import { StoreHeader } from './store-header';

const footerLink =
  'inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium hover:bg-accent';

const StoreFooter = () => {
  const loggedIn = useLoggedIn();
  return (
    <footer className="border-t bg-card">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted-foreground">
        <p>Storee — products from independent sellers.</p>
        <nav aria-label="Footer" className="flex gap-1">
          <Link to={paths.products.getHref()} className={footerLink}>
            Shop
          </Link>
          <Link
            to={
              loggedIn ? paths.app.root.getHref() : paths.auth.login.getHref()
            }
            className={footerLink}
          >
            {loggedIn ? 'My account' : 'Log in'}
          </Link>
        </nav>
      </div>
    </footer>
  );
};

type StoreLayoutProps = {
  children: React.ReactNode;
  // The reason the page needs to know about a bar at the bottom is because the bar must not cover the footer.
  hasBottomBar?: boolean;
};

export const StoreLayout = ({ children, hasBottomBar }: StoreLayoutProps) => (
  <div
    className={cn(
      'min-h-screen bg-background',
      hasBottomBar && 'pb-20 md:pb-0',
    )}
  >
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-md focus:bg-primary focus:px-4 focus:text-primary-foreground"
    >
      Skip to content
    </a>
    <StoreHeader />
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto min-h-[calc(100vh-140px)] max-w-7xl px-4 py-6 focus:outline-none"
    >
      {children}
    </main>
    <StoreFooter />
  </div>
);
