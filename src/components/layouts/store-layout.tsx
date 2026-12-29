import { Search, User2 } from 'lucide-react';
import * as React from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';

import logo from '@/assets/logo.svg';
import { paths } from '@/config/paths';
import { useUser } from '@/lib/auth';

import { CartLink } from './cart-link';

const SearchForm = () => {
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
      className="order-last flex w-full min-w-0 sm:order-none sm:w-auto sm:flex-1"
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
        className="min-h-11 w-full min-w-0 rounded-l-md border bg-background px-3 text-sm"
      />
      <button
        type="submit"
        aria-label="Search"
        className="inline-flex min-h-11 shrink-0 items-center rounded-r-md bg-primary px-4 text-primary-foreground hover:bg-primary/90"
      >
        <Search className="size-5" aria-hidden="true" />
      </button>
    </form>
  );
};

const navLink =
  'inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium hover:bg-accent';

const StoreHeader = () => {
  const loggedIn = !!useUser().data;
  const { pathname } = useLocation();
  return (
    <header className="sticky top-0 z-30 border-b bg-card">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
        <Link
          to={paths.products.getHref()}
          className="flex min-h-11 items-center gap-2"
        >
          <img className="h-9 w-auto" src={logo} alt="" />
          <span className="text-lg font-bold text-card-foreground">Storee</span>
        </Link>
        <SearchForm />
        <nav aria-label="Main" className="ml-auto flex items-center gap-1">
          {loggedIn ? (
            <>
              <CartLink />
              <Link to={paths.app.orders.getHref()} className={navLink}>
                Orders
              </Link>
              <Link
                to={paths.app.root.getHref()}
                aria-label="My account"
                className="inline-flex size-11 items-center justify-center rounded-md hover:bg-accent"
              >
                <User2 className="size-6" aria-hidden="true" />
              </Link>
            </>
          ) : (
            <>
              <Link
                to={paths.auth.login.getHref(
                  pathname === '/' ? undefined : pathname,
                )}
                className={`${navLink} text-primary`}
              >
                Log in
              </Link>
              <Link
                to={paths.auth.register.getHref()}
                className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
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

const StoreFooter = () => {
  const loggedIn = !!useUser().data;
  return (
    <footer className="border-t bg-card">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted-foreground">
        <p>Storee — products from independent sellers.</p>
        <nav aria-label="Footer" className="flex gap-1">
          <Link to={paths.products.getHref()} className={navLink}>
            Shop
          </Link>
          <Link
            to={
              loggedIn ? paths.app.root.getHref() : paths.auth.login.getHref()
            }
            className={navLink}
          >
            {loggedIn ? 'My account' : 'Log in'}
          </Link>
        </nav>
      </div>
    </footer>
  );
};

export const StoreLayout = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-screen bg-background">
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
