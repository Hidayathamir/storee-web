import { Link } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import { useWishlist } from '@/features/wishlist/api/wishlist';
import { WishlistCard } from '@/features/wishlist/components/wishlist-card';
import { useUser } from '@/lib/auth';

const WishlistRoute = () => {
  const wishlistQuery = useWishlist();
  const userId = useUser().data?.id;
  const items = wishlistQuery.data?.items ?? [];

  return (
    <ContentLayout title="Wishlist">
      <Head title="Wishlist" />
      <QueryState
        isLoading={wishlistQuery.isLoading}
        isError={wishlistQuery.isError}
        onRetry={() => wishlistQuery.refetch()}
        loadingLabel="Loading wishlist"
        errorMessage="Could not load your wishlist."
        skeletonClassName="aspect-square w-full"
      />
      {!wishlistQuery.isLoading &&
        !wishlistQuery.isError &&
        items.length === 0 && (
          <div className="rounded border bg-card p-8 text-center">
            <p className="font-medium">Wishlist is empty</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Tap the heart on a product to save it here.
            </p>
            <Link
              to={paths.products.getHref()}
              className="mt-2 inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4 hover:no-underline"
            >
              Browse products
            </Link>
          </div>
        )}
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
        {items.map((item) => (
          <WishlistCard
            key={item.id}
            item={item}
            isOwn={item.product?.seller_id === userId}
          />
        ))}
      </ul>
    </ContentLayout>
  );
};

export default WishlistRoute;
