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
  useRecommendedProducts,
  useViewedProducts,
} from '@/features/products/api/get-picks';
import {
  SearchSort,
  useSearchProducts,
} from '@/features/products/api/get-products';
import { ProductCard } from '@/features/products/components/product-card';
import { ProductRow } from '@/features/products/components/product-row';
import { useUser } from '@/lib/auth';
import { formatPriceShort } from '@/utils/format';

const SORT_OPTIONS: { value: SearchSort; label: string }[] = [
  { value: 'relevance', label: 'Relevance' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'newest', label: 'Newest' },
  { value: 'best_selling', label: 'Best selling' },
  { value: 'rating', label: 'Top rated' },
];
const PRICE_BANDS: { label: string; min?: number; max?: number }[] = [
  { label: '< Rp100rb' },
  { label: 'Rp100rb–500rb', min: 100000, max: 499999 },
  { label: 'Rp500rb–1jt', min: 500000, max: 999999 },
  { label: 'Rp1–5jt', min: 1000000, max: 4999999 },
  { label: '≥ Rp5jt', min: 5000000 },
];
const RATING_OPTIONS = [4, 3, 2, 1];
const SEARCH_MAX_LENGTH = 255;

const priceBandLabel = (from?: number, to?: number) => {
  if (from == null && to != null) return `< Rp${formatPriceShort(to)}`;
  if (from != null && to == null) return `≥ Rp${formatPriceShort(from)}`;
  if (from != null && to != null)
    return `Rp${formatPriceShort(from)}–${formatPriceShort(to)}`;
  return 'Any price';
};

const Picks = ({ loggedIn }: { loggedIn: boolean }) => (
  <>
    <ProductRow
      title={loggedIn ? 'Recommended for you' : 'Best sellers'}
      query={useRecommendedProducts()}
    />
    <ProductRow title="Recently viewed" query={useViewedProducts(loggedIn)} />
    <h2 className="mb-3 text-lg font-semibold">All products</h2>
  </>
);

const Storefront = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') ?? '';
  const categoryIdParam = searchParams.get('category_id');
  const categoryId = categoryIdParam ? Number(categoryIdParam) : undefined;
  const sellerIdParam = searchParams.get('seller_id');
  const sellerId = sellerIdParam ? Number(sellerIdParam) : undefined;
  const numParam = (key: string) => {
    const raw = searchParams.get(key);
    return raw ? Number(raw) : undefined;
  };
  const minPrice = numParam('min_price');
  const maxPrice = numParam('max_price');
  const minRating = numParam('min_rating');
  const inStock = searchParams.get('in_stock') === 'true';
  const sortParam = searchParams.get('sort') ?? '';
  const sort: SearchSort = SORT_OPTIONS.some((o) => o.value === sortParam)
    ? (sortParam as SearchSort)
    : 'relevance';
  const [searchInput, setSearchInput] = useState(q);
  const [minPriceInput, setMinPriceInput] = useState(
    searchParams.get('min_price') ?? '',
  );
  const [maxPriceInput, setMaxPriceInput] = useState(
    searchParams.get('max_price') ?? '',
  );
  const loggedIn = !!useUser().data;

  // The reason categories load for guests too is because GET /api/categories is public now, so the filter works before login.
  const categoriesQuery = useCategories();
  const categories = flattenCategories(categoriesQuery.data ?? []);

  const searchTooLong = q.length > SEARCH_MAX_LENGTH;
  // The reason browse and search share one query is because empty q on _search is the catalog browse mode (in-stock first, then newest), so no second listing path is needed.
  const searchQuery = useSearchProducts({
    params: {
      q: q || undefined,
      category_id: categoryId,
      seller_id: sellerId,
      min_price: minPrice,
      max_price: maxPrice,
      min_rating: minRating,
      in_stock: inStock || undefined,
      sort: sort === 'relevance' ? undefined : sort,
      limit: 24,
    },
    queryConfig: { enabled: !searchTooLong },
  });

  const active = searchQuery;
  const items = searchQuery.data?.pages.flatMap((p) => p.items) ?? [];
  const facets = searchQuery.data?.pages.at(-1)?.facets;
  const hasMore = !!searchQuery.hasNextPage;
  const hasFilters = !!(
    q ||
    categoryId ||
    sellerId ||
    minPrice != null ||
    maxPrice != null ||
    minRating != null ||
    inStock ||
    sort !== 'relevance'
  );

  const applySearch = () => {
    const next = new URLSearchParams(searchParams);
    if (searchInput.trim()) next.set('q', searchInput.trim());
    else next.delete('q');
    setSearchParams(next);
  };
  const applyPrice = () => {
    const next = new URLSearchParams(searchParams);
    if (minPriceInput.trim()) next.set('min_price', minPriceInput.trim());
    else next.delete('min_price');
    if (maxPriceInput.trim()) next.set('max_price', maxPriceInput.trim());
    else next.delete('max_price');
    setSearchParams(next);
  };
  const setParam = (key: string, value?: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next);
  };
  const clearFilters = () => {
    setSearchInput('');
    setMinPriceInput('');
    setMaxPriceInput('');
    setSearchParams({});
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
            {hasFilters && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={clearFilters}
              >
                Clear
              </Button>
            )}
          </form>
        </div>

        {categories.length > 0 && (
          <div
            className="mb-4 flex max-w-full gap-2 overflow-x-auto pb-2"
            role="group"
            aria-label="Filter by category"
          >
            <button
              type="button"
              onClick={() => setParam('category_id')}
              className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 py-1 text-sm ${!categoryId ? 'bg-primary text-primary-foreground' : 'bg-card'}`}
            >
              All
            </button>
            {categories.map((c) => {
              const count = facets?.categories.find(
                (f) => f.category_id === c.id,
              )?.count;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setParam('category_id', String(c.id))}
                  className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 py-1 text-sm ${categoryId === c.id ? 'bg-primary text-primary-foreground' : 'bg-card'}`}
                >
                  {c.name}
                  {count != null && (
                    <span className="ml-1 opacity-70">({count})</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="mb-6 flex flex-wrap items-end gap-3">
          <div>
            <label
              className="mb-1 block text-sm font-medium"
              htmlFor="search-sort"
            >
              Sort
            </label>
            <select
              id="search-sort"
              value={sort}
              onChange={(e) => setParam('sort', e.target.value)}
              className="min-h-11 rounded-md border bg-card px-3 text-sm"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              applyPrice();
            }}
          >
            <div>
              <label
                className="mb-1 block text-sm font-medium"
                htmlFor="min-price"
              >
                Min price (Rp)
              </label>
              <input
                id="min-price"
                type="number"
                min={0}
                value={minPriceInput}
                onChange={(e) => setMinPriceInput(e.target.value)}
                placeholder="100000"
                className="min-h-11 w-28 rounded-md border px-3 text-sm"
              />
            </div>
            <div>
              <label
                className="mb-1 block text-sm font-medium"
                htmlFor="max-price"
              >
                Max price (Rp)
              </label>
              <input
                id="max-price"
                type="number"
                min={0}
                value={maxPriceInput}
                onChange={(e) => setMaxPriceInput(e.target.value)}
                placeholder="500000"
                className="min-h-11 w-28 rounded-md border px-3 text-sm"
              />
            </div>
            <Button type="submit" size="sm">
              Apply price
            </Button>
          </form>
          <div>
            <span className="mb-1 block text-sm font-medium">Rating</span>
            <div
              className="flex gap-1"
              role="group"
              aria-label="Filter by rating"
            >
              {RATING_OPTIONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={minRating === r}
                  onClick={() =>
                    setParam(
                      'min_rating',
                      minRating === r ? undefined : String(r),
                    )
                  }
                  className={`inline-flex min-h-11 items-center rounded-md border px-3 text-sm ${minRating === r ? 'bg-primary text-primary-foreground' : 'bg-card'}`}
                >
                  {r}+
                </button>
              ))}
            </div>
          </div>
          <label className="inline-flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={inStock}
              onChange={(e) =>
                setParam('in_stock', e.target.checked ? 'true' : undefined)
              }
              className="size-4"
            />
            In stock only
          </label>
        </div>

        <div
          className="mb-6 flex max-w-full gap-2 overflow-x-auto pb-2"
          role="group"
          aria-label="Filter by price range"
        >
          <button
            type="button"
            onClick={() => {
              setMinPriceInput('');
              setMaxPriceInput('');
              const next = new URLSearchParams(searchParams);
              next.delete('min_price');
              next.delete('max_price');
              setSearchParams(next);
            }}
            className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 py-1 text-sm ${minPrice == null && maxPrice == null ? 'bg-primary text-primary-foreground' : 'bg-card'}`}
          >
            Any price
          </button>
          {PRICE_BANDS.map((band) => {
            const facet =
              facets?.price_ranges.find(
                (f) =>
                  (f.from ?? undefined) === band.min &&
                  (f.to ?? undefined) ===
                    (band.max == null ? undefined : band.max + 1),
              ) ??
              facets?.price_ranges.find(
                (f) =>
                  (f.from ?? undefined) === band.min &&
                  (f.to ?? undefined) === band.max,
              );
            const isActive =
              (band.min ?? undefined) === minPrice &&
              (band.max ?? undefined) === maxPrice;
            return (
              <button
                key={band.label}
                type="button"
                onClick={() => {
                  setMinPriceInput(band.min != null ? String(band.min) : '');
                  setMaxPriceInput(band.max != null ? String(band.max) : '');
                  const next = new URLSearchParams(searchParams);
                  if (band.min != null) next.set('min_price', String(band.min));
                  else next.delete('min_price');
                  if (band.max != null) next.set('max_price', String(band.max));
                  else next.delete('max_price');
                  setSearchParams(next);
                }}
                className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 py-1 text-sm ${isActive ? 'bg-primary text-primary-foreground' : 'bg-card'}`}
              >
                {band.label}
                {facet && (
                  <span className="ml-1 opacity-70">({facet.count})</span>
                )}
              </button>
            );
          })}
          {facets?.price_ranges.map((f) => (
            <span
              key={`${f.from ?? 'min'}-${f.to ?? 'max'}`}
              className="sr-only"
            >
              {priceBandLabel(f.from, f.to)}: {f.count}
            </span>
          ))}
        </div>

        {sellerId != null && (
          <p className="mb-4 text-sm text-muted-foreground">
            Seller #{sellerId}{' '}
            <button
              type="button"
              className="underline"
              onClick={() => setParam('seller_id')}
            >
              Clear seller filter
            </button>
          </p>
        )}

        {searchTooLong && (
          <div
            role="alert"
            className="mb-6 rounded border bg-card p-8 text-center"
          >
            <p className="font-medium text-destructive">
              Search is too long (max {SEARCH_MAX_LENGTH} characters).
            </p>
          </div>
        )}

        {!hasFilters && <Picks loggedIn={loggedIn} />}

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
              isLoading={searchQuery.isFetchingNextPage}
              onClick={() => searchQuery.fetchNextPage()}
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
