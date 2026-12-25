import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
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

  const categoriesQuery = useCategories({
    queryConfig: { enabled: loggedIn },
  });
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
    <div className="mx-auto max-w-7xl px-4 py-6">
      <Head
        title="Storee — Shop"
        description="Browse and buy products on Storee"
      />

      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Storee</h1>
          <p className="text-sm text-gray-500">
            Products from independent sellers.
          </p>
          {loggedIn ? (
            <Link
              to={paths.app.root.getHref()}
              className="mt-1 inline-flex min-h-11 min-w-11 items-center justify-center text-sm text-blue-600 hover:underline"
            >
              Dashboard
            </Link>
          ) : (
            <Link
              to={paths.auth.login.getHref()}
              className="mt-1 inline-flex min-h-11 min-w-11 items-center justify-center text-sm text-blue-600 hover:underline"
            >
              Log in
            </Link>
          )}
        </div>
        <form
          className="flex gap-2"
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
            className="min-h-11 w-64 max-w-full rounded-md border px-3 text-sm"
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

      {loggedIn && categories.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              const next = new URLSearchParams(searchParams);
              next.delete('category_id');
              setSearchParams(next);
            }}
            className={`inline-flex min-h-11 items-center rounded-full border px-4 py-1 text-sm ${!categoryId ? 'bg-blue-600 text-white' : 'bg-white'}`}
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
              className={`inline-flex min-h-11 items-center rounded-full border px-4 py-1 text-sm ${categoryId === c.id ? 'bg-blue-600 text-white' : 'bg-white'}`}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}

      {active.isLoading && (
        <p className="text-sm text-gray-500">Loading products…</p>
      )}
      {active.isError && (
        <p className="text-sm text-red-600">
          Could not load products. Is the API running?
        </p>
      )}
      {!active.isLoading && items.length === 0 && (
        <div className="rounded border bg-white p-8 text-center">
          <p className="font-medium">No products yet</p>
          <p className="mt-1 text-sm text-gray-500">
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
    </div>
  );
};

export default Storefront;
