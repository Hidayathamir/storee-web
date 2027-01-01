import { SearchX, Store, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';

import { StoreLayout } from '@/components/layouts/store-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { groupField } from '@/components/ui/form/money-input';
import { QueryState } from '@/components/ui/query-state';
import {
  flattenCategories,
  useCategories,
} from '@/features/categories/api/get-categories';
import { CategoryTiles } from '@/features/categories/components/category-tiles';
import {
  useOnSaleProducts,
  useRecommendedProducts,
  useViewedProducts,
} from '@/features/products/api/get-picks';
import {
  SearchSort,
  useSearchProducts,
} from '@/features/products/api/get-products';
import { ProductCard } from '@/features/products/components/product-card';
import { ProductRow } from '@/features/products/components/product-row';
import { useLoggedIn } from '@/lib/auth';
import { cn } from '@/utils/cn';
import { formatPriceShort } from '@/utils/format';
import { groupDigits, parseMoney } from '@/utils/money';
import { toId } from '@/utils/to-id';

const SORT_OPTIONS: { value: SearchSort; label: string }[] = [
  { value: 'relevance', label: 'Relevance' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'newest', label: 'Newest' },
  { value: 'best_selling', label: 'Best selling' },
  { value: 'rating', label: 'Top rated' },
];
const PRICE_BANDS: { label: string; min?: number; max?: number }[] = [
  { label: '< Rp100rb', max: 99999 },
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

type PicksProps = {
  loggedIn: boolean;
  // The reason the rows wait for the list is because a small shop has no rows, and products must not show and then go away.
  isWaiting: boolean;
};

const Picks = ({ loggedIn, isWaiting }: PicksProps) => {
  const recommended = useRecommendedProducts();
  const viewed = useViewedProducts(loggedIn);
  const viewedIds = new Set(viewed.data?.items.map((item) => item.id));
  // The reason viewed products leave the first row is because the same product in two rows wastes the space of a new one.
  const fresh = recommended.data?.items.filter(
    (item) => !viewedIds.has(item.id),
  );
  return (
    <>
      <ProductRow
        title={loggedIn ? 'Recommended for you' : 'Best sellers'}
        query={{
          data: fresh && { items: fresh },
          isLoading: isWaiting || recommended.isLoading || viewed.isLoading,
        }}
      />
      {!isWaiting && <ProductRow title="Recently viewed" query={viewed} />}
    </>
  );
};

// The reason a wrong order is turned around is because the buyer means the prices between the two numbers.
const inOrder = (low?: number, high?: number) =>
  low != null && high != null && low > high ? [high, low] : [low, high];

const Storefront = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') ?? '';
  const categoryIdParam = searchParams.get('category_id');
  const categoryId = toId(categoryIdParam) || undefined;
  const sellerIdParam = searchParams.get('seller_id');
  const sellerId = toId(sellerIdParam) || undefined;
  const numParam = (key: string) => {
    const raw = searchParams.get(key);
    const value = raw ? Number(raw) : NaN;
    return value >= 0 ? value : undefined;
  };
  const [minPrice, maxPrice] = inOrder(
    numParam('min_price'),
    numParam('max_price'),
  );
  const minRating = numParam('min_rating');
  const inStock = searchParams.get('in_stock') === 'true';
  const sortParam = searchParams.get('sort') ?? '';
  const sort: SearchSort = SORT_OPTIONS.some((o) => o.value === sortParam)
    ? (sortParam as SearchSort)
    : 'relevance';
  const [showFilters, setShowFilters] = useState(false);
  const [minPriceInput, setMinPriceInput] = useState(
    searchParams.get('min_price') ?? '',
  );
  const [maxPriceInput, setMaxPriceInput] = useState(
    searchParams.get('max_price') ?? '',
  );
  const loggedIn = useLoggedIn();
  const onSaleQuery = useOnSaleProducts();
  // The reason the row waits for its products is because an empty box would push the list down and then go away.
  const onSale = { data: onSaleQuery.data, isLoading: false };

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
  // The reason a small shop has no extra rows is because the list below already shows every product.
  const isSmallShop =
    searchQuery.data?.pages.length === 1 && !searchQuery.hasNextPage;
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

  const filterCount = [
    categoryId,
    minPrice ?? maxPrice,
    minRating,
    inStock || undefined,
  ].filter((value) => value != null).length;

  const applyPrice = () => {
    const next = new URLSearchParams(searchParams);
    const typed = (text: string) =>
      text.trim() ? parseMoney(text) : undefined;
    const [low, high] = inOrder(typed(minPriceInput), typed(maxPriceInput));
    setMinPriceInput(low?.toString() ?? '');
    setMaxPriceInput(high?.toString() ?? '');
    if (low != null) next.set('min_price', String(low));
    else next.delete('min_price');
    if (high != null) next.set('max_price', String(high));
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
    setMinPriceInput('');
    setMaxPriceInput('');
    setSearchParams({});
  };

  // The reason the tag changes is because the home page has its own hidden title, and each page needs one main title.
  const Title = hasFilters ? 'h1' : 'h2';

  return (
    <StoreLayout>
      <Head
        title="Storee — Shop"
        description="Browse and buy products on Storee"
      />

      {!hasFilters && (
        <>
          <h1 className="sr-only">Products from independent sellers</h1>
          <CategoryTiles />
          <ProductRow title="Flash sale" query={onSale} />
          {!isSmallShop && (
            <Picks loggedIn={loggedIn} isWaiting={searchQuery.isLoading} />
          )}
        </>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Title className="min-w-0 text-xl font-bold [overflow-wrap:anywhere]">
          {q ? `Results for “${q}”` : 'All products'}
        </Title>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="sm:hidden"
            aria-expanded={showFilters}
            aria-controls="product-filters"
            onClick={() => setShowFilters(!showFilters)}
            icon={<SlidersHorizontal className="size-4" aria-hidden="true" />}
          >
            Filters{filterCount > 0 && ` (${filterCount})`}
          </Button>
          {hasFilters && (
            <Button variant="outline" onClick={clearFilters}>
              Clear all
            </Button>
          )}
        </div>
      </div>

      <div
        id="product-filters"
        className={cn('sm:block', !showFilters && 'hidden')}
      >
        {hasFilters && categories.length > 0 && (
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
            className="flex flex-wrap items-end gap-2"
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
                inputMode="numeric"
                autoComplete="off"
                value={groupDigits(minPriceInput)}
                onChange={(e) => {
                  groupField(e.target);
                  setMinPriceInput(e.target.value);
                }}
                placeholder="100.000"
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
                inputMode="numeric"
                autoComplete="off"
                value={groupDigits(maxPriceInput)}
                onChange={(e) => {
                  groupField(e.target);
                  setMaxPriceInput(e.target.value);
                }}
                placeholder="500.000"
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
            aria-pressed={minPrice == null && maxPrice == null}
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
                aria-pressed={isActive}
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
        active.isLoadingError && (
          <QueryState
            isLoading={false}
            isError
            onRetry={() => active.refetch()}
            loadingLabel="Loading products"
            errorMessage="Could not load products. Please try again."
          />
        )
      )}
      {!searchTooLong &&
        !active.isLoading &&
        !active.isLoadingError &&
        items.length === 0 && (
          <EmptyState
            icon={hasFilters ? SearchX : Store}
            title={hasFilters ? 'No products found' : 'No products yet'}
            hint={
              hasFilters
                ? 'Try another word, or use fewer filters.'
                : 'Sellers have not listed anything yet.'
            }
          >
            {hasFilters && (
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </EmptyState>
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
    </StoreLayout>
  );
};

export default Storefront;
