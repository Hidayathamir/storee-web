import { Heart } from 'lucide-react';
import { Link } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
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
        isError={wishlistQuery.isLoadingError}
        onRetry={() => wishlistQuery.refetch()}
        loadingLabel="Loading wishlist"
        errorMessage="Could not load your wishlist."
        skeletonClassName="aspect-square w-full"
      />
      {!wishlistQuery.isLoading &&
        !wishlistQuery.isLoadingError &&
        items.length === 0 && (
          <EmptyState
            icon={Heart}
            title="Wishlist is empty"
            hint="Tap the heart on a product to save it here."
          >
            <Link to={paths.products.getHref()} className={buttonVariants()}>
              Browse products
            </Link>
          </EmptyState>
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
