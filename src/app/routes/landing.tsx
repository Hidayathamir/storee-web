import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import logo from '@/assets/logo.svg';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import {
  flattenCategories,
  useCategories,
} from '@/features/categories/api/get-categories';
import {
  useProducts,
  useSearchProducts,
} from '@/features/products/api/get-products';
import { ProductCard } from '@/features/products/components/product-card';
import { useUser } from '@/lib/auth';

const Storefront = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') ?? '';
  const categoryIdParam = searchParams.get('category_id');
  const categoryId = categoryIdParam ? Number(categoryIdParam) : undefined;
  const [searchInput, setSearchInput] = useState(q);
  const loggedIn = !!useUser().data;

  // The reason categories load for guests too is because GET /api/categories is public now, so the filter works before login.
  const categoriesQuery = useCategories();
  const categories = flattenCategories(categoriesQuery.data ?? []);

  const productsQuery = useProducts({
    params: { category_id: categoryId, status: 'active', limit: 24 },
    queryConfig: { enabled: !q },
  });
  const searchQuery = useSearchProducts({
    params: { q, category_id: categoryId, limit: 24 },
    queryConfig: { enabled: !!q },
  });

  const active = q ? searchQuery : productsQuery;
  const items = q
    ? (searchQuery.data?.pages.flatMap((p) => p.items) ?? [])
    : (productsQuery.data?.pages.flatMap((p) => p.items) ?? []);
  const hasMore = q ? !!searchQuery.hasNextPage : !!productsQuery.hasNextPage;

  const applySearch = () => {
    const next = new URLSearchParams(searchParams);
    if (searchInput.trim()) next.set('q', searchInput.trim());
    else next.delete('q');
    setSearchParams(next);
  };

  return (
    <div className="min-h-screen bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-md focus:bg-primary focus:px-4 focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <Head
        title="Storee — Shop"
        description="Browse and buy products on Storee"
      />

      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <Link
            to={paths.products.getHref()}
            className="flex min-h-11 items-center gap-2"
          >
            <img className="h-9 w-auto" src={logo} alt="" />
            <span className="text-lg font-bold text-card-foreground">
              Storee
            </span>
          </Link>
          <nav aria-label="Main" className="ml-auto flex items-center gap-1">
            {loggedIn ? (
              <>
                <Link
                  to={paths.app.cart.getHref()}
                  className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium hover:bg-accent"
                >
                  Cart
                </Link>
                <Link
                  to={paths.app.orders.getHref()}
                  className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium hover:bg-accent"
                >
                  Orders
                </Link>
                <Link
                  to={paths.app.root.getHref()}
                  className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium hover:bg-accent"
                >
                  Dashboard
                </Link>
              </>
            ) : (
              <>
                <Link
                  to={paths.auth.login.getHref()}
                  className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-primary hover:bg-accent"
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

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto min-h-[calc(100vh-140px)] max-w-7xl px-4 py-6 focus:outline-none"
      >
        <section className="mb-8 rounded-2xl bg-primary px-6 py-10 text-primary-foreground sm:px-10">
          <h1 className="max-w-2xl text-3xl font-bold sm:text-4xl">
            Products from independent sellers
          </h1>
          <p className="mt-2 max-w-xl text-primary-foreground/80">
            Browse active listings, compare prices, and buy directly on Storee.
          </p>
        </section>

        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">Latest products</h2>
            <p className="text-sm text-muted-foreground">
              {q ? `Results for “${q}”` : 'Fresh listings from sellers'}
            </p>
          </div>
          <form
            className="flex w-full min-w-0 gap-2 sm:w-auto"
            onSubmit={(e) => {
              e.preventDefault();
              applySearch();
            }}
          >
            <label className="sr-only" htmlFor="product-search">
              Search products
            </label>
            <input
              id="product-search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search products…"
              className="min-h-11 w-64 min-w-0 flex-1 rounded-md border px-3 text-sm sm:flex-none"
            />
            <Button type="submit" size="sm">
              Search
            </Button>
            {(q || categoryId) && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setSearchInput('');
                  setSearchParams({});
                }}
              >
                Clear
              </Button>
            )}
          </form>
        </div>

        {categories.length > 0 && (
          <div
            className="mb-6 flex max-w-full gap-2 overflow-x-auto pb-2"
            role="group"
            aria-label="Filter by category"
          >
            <button
              type="button"
              onClick={() => {
                const next = new URLSearchParams(searchParams);
                next.delete('category_id');
                setSearchParams(next);
              }}
              className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 py-1 text-sm ${!categoryId ? 'bg-primary text-primary-foreground' : 'bg-card'}`}
            >
              All
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  const next = new URLSearchParams(searchParams);
                  next.set('category_id', String(c.id));
                  setSearchParams(next);
                }}
                className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 py-1 text-sm ${categoryId === c.id ? 'bg-primary text-primary-foreground' : 'bg-card'}`}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}

        {active.isLoading ? (
          <div
            role="status"
            aria-label="Loading products"
            className="grid min-h-[480px] grid-cols-2 content-start gap-4 sm:grid-cols-3 lg:grid-cols-4"
          >
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="aspect-square w-full animate-pulse rounded-lg bg-muted"
              />
            ))}
          </div>
        ) : (
          active.isError && (
            <QueryState
              isLoading={false}
              isError
              onRetry={() => active.refetch()}
              loadingLabel="Loading products"
              errorMessage="Could not load products. Please try again."
            />
          )
        )}
        {!active.isLoading && !active.isError && items.length === 0 && (
          <div className="rounded border bg-card p-8 text-center">
            <p className="font-medium">No products yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {q
                ? `No results for “${q}”.`
                : 'Sellers have not listed anything yet.'}
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

        {hasMore && (
          <div className="mt-6 text-center">
            <Button
              variant="outline"
              isLoading={
                q
                  ? searchQuery.isFetchingNextPage
                  : productsQuery.isFetchingNextPage
              }
              onClick={() =>
                q ? searchQuery.fetchNextPage() : productsQuery.fetchNextPage()
              }
            >
              Load more
            </Button>
          </div>
        )}
      </main>

      <footer className="border-t bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted-foreground">
          <p>Storee — products from independent sellers.</p>
          <nav aria-label="Footer" className="flex gap-1">
            <Link
              to={paths.products.getHref()}
              className="inline-flex min-h-11 items-center rounded-md px-3 hover:bg-accent"
            >
              Shop
            </Link>
            {loggedIn ? (
              <Link
                to={paths.app.root.getHref()}
                className="inline-flex min-h-11 items-center rounded-md px-3 hover:bg-accent"
              >
                Dashboard
              </Link>
            ) : (
              <Link
                to={paths.auth.login.getHref()}
                className="inline-flex min-h-11 items-center rounded-md px-3 hover:bg-accent"
              >
                Log in
              </Link>
            )}
          </nav>
        </div>
      </footer>
    </div>
  );
};

export default Storefront;
