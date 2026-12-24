import { Link } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { paths } from '@/config/paths';
import {
  useRemoveFromWishlist,
  useWishlist,
} from '@/features/wishlist/api/wishlist';
import { formatPrice } from '@/utils/format';

const WishlistRoute = () => {
  const wishlistQuery = useWishlist();
  const removeWish = useRemoveFromWishlist();
  const items = wishlistQuery.data?.items ?? [];

  return (
    <ContentLayout title="Wishlist">
      <Head title="Wishlist" />
      {wishlistQuery.isLoading && <p className="text-sm">Loading wishlist…</p>}
      {!wishlistQuery.isLoading && items.length === 0 && (
        <div className="rounded border bg-white p-8 text-center">
          <p className="font-medium">Wishlist is empty</p>
          <p className="mt-1 text-sm text-gray-500">
            Tap the heart on a product to save it here.
          </p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((item) => (
          <div
            key={item.id}
            className="overflow-hidden rounded-lg border bg-white shadow-sm"
          >
            {item.product ? (
              <Link
                to={paths.product.getHref(item.product.id)}
                className="block"
              >
                <div className="flex aspect-square items-center justify-center bg-gray-100">
                  {item.product.images?.[0] ? (
                    <img
                      src={item.product.images[0]}
                      alt={item.product.name}
                      className="size-full object-cover"
                    />
                  ) : (
                    <span className="text-gray-400">No image</span>
                  )}
                </div>
                <div className="p-3">
                  <p className="truncate text-sm font-medium">
                    {item.product.name}
                  </p>
                  <p className="text-sm font-semibold">
                    {formatPrice(item.product.price)}
                  </p>
                </div>
              </Link>
            ) : (
              <p className="p-3 text-sm">
                Product #{item.product_id} unavailable
              </p>
            )}
            <div className="px-3 pb-3">
              <Button
                size="sm"
                variant="outline"
                isLoading={removeWish.isPending}
                onClick={() => removeWish.mutate(item.product_id)}
              >
                Remove
              </Button>
            </div>
          </div>
        ))}
      </div>
    </ContentLayout>
  );
};

export default WishlistRoute;
