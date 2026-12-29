import { Link } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import { useAddCartItem } from '@/features/cart/api/cart';
import {
  useRemoveFromWishlist,
  useWishlist,
} from '@/features/wishlist/api/wishlist';
import { useUser } from '@/lib/auth';
import { formatPrice } from '@/utils/format';

const WishlistRoute = () => {
  const wishlistQuery = useWishlist();
  const removeWish = useRemoveFromWishlist();
  const addCart = useAddCartItem();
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
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((item) => (
          <div
            key={item.id}
            className="overflow-hidden rounded-lg border bg-card shadow-sm"
          >
            {item.product ? (
              <Link
                to={paths.product.getHref(item.product.id)}
                className="block"
              >
                <div className="flex aspect-square items-center justify-center bg-muted">
                  {item.product.images?.[0] ? (
                    <img
                      src={item.product.images[0]}
                      alt={item.product.name}
                      loading="lazy"
                      decoding="async"
                      className="size-full object-cover"
                    />
                  ) : (
                    <span className="text-muted-foreground">No image</span>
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
            <div className="flex flex-wrap gap-2 px-3 pb-3">
              {item.product?.variants?.[0] &&
                item.product.seller_id !== userId && (
                  <Button
                    size="sm"
                    isLoading={addCart.isPending}
                    onClick={() =>
                      addCart.mutate({
                        variant_id: item.product!.variants![0].id,
                        quantity: 1,
                      })
                    }
                  >
                    Add to cart
                  </Button>
                )}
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
