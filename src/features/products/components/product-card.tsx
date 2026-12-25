import { Heart, ShoppingCart, Star } from 'lucide-react';
import { Link } from 'react-router';

import { paths } from '@/config/paths';
import {
  useAddToWishlist,
  useRemoveFromWishlist,
  useWishlistStatus,
} from '@/features/wishlist/api/wishlist';
import { useUser } from '@/lib/auth';
import { Product } from '@/types/api';
import { cn } from '@/utils/cn';
import { formatPrice } from '@/utils/format';

export const ProductCard = ({ product }: { product: Product }) => {
  const loggedIn = !!useUser().data;
  const statusQuery = useWishlistStatus({
    productId: product.id,
    queryConfig: { enabled: loggedIn },
  });
  const addWish = useAddToWishlist();
  const removeWish = useRemoveFromWishlist();
  const wishlisted = !!(statusQuery.data as { wishlisted?: boolean })
    ?.wishlisted;

  const toggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    if (wishlisted) removeWish.mutate(product.id);
    else addWish.mutate(product.id);
  };

  return (
    <div className="relative overflow-hidden rounded-lg border bg-white shadow-sm">
      <Link to={paths.product.getHref(product.id)} className="block">
        <div className="flex aspect-square items-center justify-center bg-gray-100">
          {product.images?.[0] ? (
            <img
              src={product.images[0]}
              alt={product.name}
              className="size-full object-cover"
            />
          ) : (
            <ShoppingCart className="size-10 text-gray-400" />
          )}
        </div>
        <div className="space-y-1 p-3">
          <p className="truncate text-sm font-medium text-gray-900">
            {product.name}
          </p>
          <p className="flex items-center gap-1 text-xs text-gray-500">
            <Star className="size-3" />
            {product.average_rating?.toFixed(1) ?? '0.0'} (
            {product.review_count})
          </p>
          <p className="text-sm font-semibold text-gray-900">
            {formatPrice(product.price)}
          </p>
        </div>
      </Link>
      {loggedIn && (
        <button
          type="button"
          aria-label="Toggle wishlist"
          onClick={toggleWishlist}
          className="absolute right-2 top-2 flex size-11 items-center justify-center rounded-full bg-white shadow"
        >
          <Heart
            className={cn(
              'size-4',
              wishlisted ? 'fill-red-500 text-red-500' : 'text-gray-500',
            )}
          />
        </button>
      )}
    </div>
  );
};
