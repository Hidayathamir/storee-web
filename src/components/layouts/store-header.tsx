import { Search } from 'lucide-react';
import * as React from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';

import logo from '@/assets/logo.svg';
import { paths } from '@/config/paths';
import { useLoggedIn, useUser } from '@/lib/auth';
import { cn } from '@/utils/cn';

import { CartLink } from './cart-link';
import { NotificationLink } from './notification-link';
import { UserPhoto } from './user-photo';

const SearchForm = ({ className }: { className?: string }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  // The reason the product list is special is because "q" on a shop page is the search inside that shop.
  const onList = pathname === '/' || pathname === paths.products.getHref();
  const q = onList ? (searchParams.get('q') ?? '') : '';
  return (
    <form
      key={q}
      role="search"
      className={cn(
        'order-last flex w-full min-w-0 sm:order-none sm:w-auto sm:flex-1',
        className,
      )}
      onSubmit={(e) => {
        e.preventDefault();
        const text = String(
          new FormData(e.currentTarget).get('q') ?? '',
        ).trim();
        const next = new URLSearchParams(onList ? searchParams : undefined);
        if (text) next.set('q', text);
        else next.delete('q');
        navigate({
          pathname: onList ? pathname : paths.products.getHref(),
          search: next.toString(),
        });
      }}
    >
      <label className="sr-only" htmlFor="product-search">
        Search products
      </label>
      <input
        id="product-search"
        name="q"
        type="search"
        defaultValue={q}
        placeholder="Search products…"
        className="min-h-11 w-full min-w-0 rounded-l-md border-0 bg-background px-3 text-sm text-foreground"
      />
      <button
        type="submit"
        aria-label="Search"
        className="inline-flex min-h-11 shrink-0 items-center rounded-r-md bg-secondary px-4 text-secondary-foreground hover:bg-secondary/80"
      >
        <Search className="size-5" aria-hidden="true" />
      </button>
    </form>
  );
};

const navLink =
  'inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium hover:bg-white/10';

type StoreHeaderProps = {
  menu?: React.ReactNode;
  // The reason the account part can be replaced is because the account pages show a menu there, and a link to themselves is of no use.
  account?: React.ReactNode;
};

export const StoreHeader = ({ menu, account }: StoreHeaderProps) => {
  const user = useUser();
  const loggedIn = useLoggedIn();
  const { pathname } = useLocation();
  return (
    <header className="sticky top-0 z-30 bg-primary text-primary-foreground">
      <div
        className={cn(
          'mx-auto flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 sm:h-16 sm:flex-nowrap sm:gap-x-4',
          !account && 'max-w-7xl',
        )}
      >
        {menu}
        <Link
          to={paths.products.getHref()}
          className="flex min-h-11 items-center gap-2"
        >
          <img className="h-9 w-auto" src={logo} alt="" />
          <span className="font-display text-xl font-bold">Storee</span>
        </Link>
        {/* The reason a phone has no product search on the account pages is because it looks like a search in the orders or chats of that page. */}
        <SearchForm className={account ? 'hidden sm:flex' : undefined} />
        <nav aria-label="Main" className="ml-auto flex items-center gap-1">
          {account ? (
            <>
              <NotificationLink />
              <CartLink />
              {account}
            </>
          ) : loggedIn ? (
            <>
              <NotificationLink />
              <CartLink />
              <Link
                to={paths.app.orders.getHref()}
                className={cn(navLink, 'hidden sm:inline-flex')}
              >
                Orders
              </Link>
              <Link
                to={paths.app.root.getHref()}
                aria-label="My account"
                className="inline-flex size-11 items-center justify-center rounded-md hover:bg-white/10"
              >
                <UserPhoto url={user.data?.avatar_url} />
              </Link>
            </>
          ) : (
            <>
              <Link
                to={paths.auth.login.getHref(
                  pathname === '/' ? undefined : pathname,
                )}
                className={navLink}
              >
                Log in
              </Link>
              <Link
                to={paths.auth.register.getHref()}
                className="inline-flex min-h-11 items-center rounded-md bg-background px-4 text-sm font-medium text-primary hover:bg-background/90"
              >
                Register
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
};
