import { SearchX, Store, Star } from 'lucide-react';
import { ReactNode } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';

import { StoreLayout } from '@/components/layouts/store-layout';
import { Head } from '@/components/seo';
import { Button, buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import {
  SearchSort,
  useSearchProducts,
} from '@/features/products/api/get-products';
import { ProductCard } from '@/features/products/components/product-card';
import {
  useFollowSeller,
  useFollowStatus,
  useUnfollowSeller,
} from '@/features/seller/api/ship-follow';
import { useShop } from '@/features/shops/api/get-shop';
import { BanButton } from '@/features/users/components/ban-button';
import { ShopVouchers } from '@/features/vouchers/components/shop-vouchers';
import { ApiError } from '@/lib/api-client';
import { useUser } from '@/lib/auth';
import { Shop } from '@/types/api';
import { cn } from '@/utils/cn';
import { toId } from '@/utils/to-id';

const SORT_OPTIONS: { value: SearchSort; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'best_selling', label: 'Best selling' },
  { value: 'rating', label: 'Top rated' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
];

const linkClass =
  'inline-flex min-h-11 items-center rounded-md border border-primary-foreground/50 px-4 text-sm font-medium hover:bg-white/10';

const ShopActions = ({ shop }: { shop: Shop }) => {
  const user = useUser().data;
  const location = useLocation();
  const isOwn = user?.id === shop.id;
  const status = useFollowStatus({
    sellerId: shop.id,
    queryConfig: { enabled: !!user && !isOwn },
  });
  const follow = useFollowSeller();
  const unfollow = useUnfollowSeller();

  if (isOwn)
    return (
      <Link to={paths.app.sellerProducts.getHref()} className={linkClass}>
        Manage products
      </Link>
    );
  const isFollowing = !!status.data?.following;
  return (
    <>
      {user ? (
        <Button
          variant={isFollowing ? 'ghost' : 'secondary'}
          className={cn(
            isFollowing &&
              'border border-primary-foreground/50 hover:bg-white/10 hover:text-primary-foreground',
          )}
          disabled={!status.data}
          isLoading={follow.isPending || unfollow.isPending}
          onClick={() => (isFollowing ? unfollow : follow).mutate(shop.id)}
        >
          {isFollowing ? 'Unfollow' : 'Follow'}
        </Button>
      ) : (
        <Link
          to={paths.auth.login.getHref(location.pathname)}
          className={linkClass}
        >
          Log in to follow
        </Link>
      )}
      <Link to={paths.app.chat.getHref(shop.id)} className={linkClass}>
        Chat
      </Link>
      {user?.is_admin && (
        <BanButton
          userId={shop.id}
          name={`${shop.name} (@${shop.username})`}
          label="Ban seller"
        />
      )}
    </>
  );
};

type ShopFactProps = { label: string; children: ReactNode };

const ShopFact = ({ label, children }: ShopFactProps) => (
  <div className="flex flex-col-reverse gap-0.5 px-2 py-4 text-center">
    <dt className="text-xs text-muted-foreground sm:text-sm">{label}</dt>
    <dd className="flex items-center justify-center gap-1 font-display text-lg font-semibold sm:text-xl">
      {children}
    </dd>
  </div>
);

const ShopHeader = ({ shop }: { shop: Shop }) => (
  <header className="overflow-hidden rounded-lg border bg-card">
    <div className="flex flex-wrap items-center gap-4 bg-primary p-4 text-primary-foreground sm:p-6">
      {shop.avatar_url ? (
        <img
          src={shop.avatar_url}
          alt=""
          className="size-20 shrink-0 rounded-full object-cover ring-2 ring-primary-foreground"
        />
      ) : (
        <span
          aria-hidden="true"
          className="flex size-20 shrink-0 items-center justify-center rounded-full bg-primary-foreground font-display text-3xl font-semibold text-primary"
        >
          {(shop.name || shop.username).charAt(0).toUpperCase()}
        </span>
      )}
      <div className="min-w-0 flex-1 basis-48">
        <h1 className="break-words text-2xl font-bold sm:text-3xl">
          {shop.name || shop.username}
        </h1>
        <p className="break-words text-sm text-primary-foreground/80">
          @{shop.username}
          {shop.joined_at &&
            ` · Joined ${new Date(shop.joined_at).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <ShopActions shop={shop} />
      </div>
    </div>
    <dl className="grid grid-cols-3 divide-x">
      <ShopFact label={shop.review_count > 0 ? 'Rating' : 'No reviews yet'}>
        {shop.review_count > 0 ? (
          <>
            <Star
              className="size-5 fill-amber-400 text-amber-400"
              aria-hidden="true"
            />
            {shop.average_rating.toFixed(1)} ({shop.review_count})
          </>
        ) : (
          '–'
        )}
      </ShopFact>
      <ShopFact label="Products">{shop.product_count}</ShopFact>
      <ShopFact label="Followers">{shop.follower_count}</ShopFact>
    </dl>
    {shop.bio && (
      <p className="whitespace-pre-line break-words border-t p-4 text-sm">
        {shop.bio}
      </p>
    )}
  </header>
);

const ShopProducts = ({ shop }: { shop: Shop }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') ?? '';
  const sort =
    SORT_OPTIONS.find((o) => o.value === searchParams.get('sort'))?.value ??
    'newest';
  const query = useSearchProducts({
    params: { q: q || undefined, seller_id: shop.id, sort, limit: 24 },
  });
  // The reason the status is checked here is because the server also gives the owner and an admin the products that a buyer cannot see.
  const items =
    query.data?.pages
      .flatMap((page) => page.items)
      .filter((product) => product.status === 'active') ?? [];
  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
  };

  return (
    <section className="mt-6" aria-labelledby="shop-products">
      <h2 id="shop-products" className="text-xl font-bold">
        Products
      </h2>
      <div className="my-4 flex flex-wrap items-end justify-between gap-3">
        <form
          key={q}
          className="flex w-full min-w-0 gap-2 sm:w-auto"
          onSubmit={(e) => {
            e.preventDefault();
            setParam(
              'q',
              String(new FormData(e.currentTarget).get('q') ?? '').trim(),
            );
          }}
        >
          <label className="sr-only" htmlFor="shop-search">
            Search in this shop
          </label>
          <input
            id="shop-search"
            name="q"
            defaultValue={q}
            maxLength={255}
            placeholder="Search in this shop…"
            className="min-h-11 w-64 min-w-0 flex-1 rounded-md border px-3 text-sm sm:flex-none"
          />
          <Button type="submit" size="sm">
            Search shop
          </Button>
        </form>
        <label className="flex items-center gap-2 text-sm font-medium">
          Sort
          <select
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
        </label>
      </div>
      <QueryState
        isLoading={query.isLoading}
        isError={query.isLoadingError}
        onRetry={() => query.refetch()}
        loadingLabel="Loading products"
        errorMessage="Could not load the products."
      />
      {query.data && items.length === 0 && !query.hasNextPage && (
        <EmptyState
          icon={q ? SearchX : Store}
          title={q ? `No results for “${q}”` : 'This shop has no products yet'}
          hint={q ? 'Try another word.' : undefined}
        />
      )}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
      {query.hasNextPage && (
        <div className="mt-6 text-center">
          <Button
            variant="outline"
            isLoading={query.isFetchingNextPage}
            onClick={() => query.fetchNextPage()}
          >
            Load more
          </Button>
        </div>
      )}
    </section>
  );
};

const ShopRoute = () => {
  const sellerId = toId(useParams().sellerId);
  const query = useShop(sellerId);
  const shop = query.data;
  const title = shop ? shop.name || shop.username : 'Shop';

  if (!sellerId || (query.error as ApiError | null)?.status === 404)
    return (
      <StoreLayout>
        <EmptyState
          icon={SearchX}
          title="We cannot find this shop"
          hint="The link is wrong, or the shop is gone."
        >
          <Link to={paths.products.getHref()} className={buttonVariants()}>
            See all products
          </Link>
        </EmptyState>
      </StoreLayout>
    );

  return (
    <StoreLayout>
      <Head title={title} />
      <Link
        to={paths.products.getHref()}
        className="mb-4 inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4 hover:no-underline"
      >
        ← All products
      </Link>
      <QueryState
        isLoading={query.isLoading}
        isError={query.isLoadingError}
        onRetry={() => query.refetch()}
        loadingLabel="Loading shop"
        errorMessage="Could not load this shop."
      />
      {shop?.banned && (
        <div className="rounded border bg-card p-8 text-center">
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="mt-2">This shop is closed.</p>
        </div>
      )}
      {shop && !shop.banned && (
        <>
          <ShopHeader shop={shop} />
          <div className="mt-6">
            <ShopVouchers sellerId={shop.id} />
          </div>
          <ShopProducts shop={shop} />
        </>
      )}
    </StoreLayout>
  );
};

export default ShopRoute;
