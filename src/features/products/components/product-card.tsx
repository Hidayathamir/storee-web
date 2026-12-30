import { Heart, ShoppingCart, Star } from 'lucide-react';
import { Link } from 'react-router';

import { paths } from '@/config/paths';
import {
  useAddToWishlist,
  useRemoveFromWishlist,
  useWishlistStatus,
} from '@/features/wishlist/api/wishlist';
import { useLoggedIn } from '@/lib/auth';
import { Product } from '@/types/api';
import { cn } from '@/utils/cn';
import { formatPrice, formatSold } from '@/utils/format';
import { salePrice } from '@/utils/sale-price';

import { SaleTag } from './sale-tag';

export const ProductCard = ({ product }: { product: Product }) => {
  const loggedIn = useLoggedIn();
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

  const { now, before, percent } = salePrice(product);

  return (
    <div className="group relative overflow-hidden rounded-lg border bg-card shadow-sm transition-shadow hover:shadow-md">
      <Link to={paths.product.getHref(product.id)} className="block">
        <div className="flex aspect-square items-center justify-center bg-muted">
          {product.images?.[0] ? (
            <img
              src={product.images[0]}
              alt={product.name}
              loading="lazy"
              decoding="async"
              className="size-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none"
            />
          ) : (
            <ShoppingCart
              className="size-10 text-muted-foreground"
              aria-hidden="true"
            />
          )}
        </div>
        {percent > 0 && (
          <SaleTag percent={percent} className="absolute left-0 top-2" />
        )}
        {(product.images?.length ?? 0) > 1 && (
          <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-xs font-medium text-white">
            {product.images!.length} photos
          </span>
        )}
        <div className="space-y-1 p-3">
          <p className="line-clamp-2 min-h-10 break-words text-sm font-medium text-card-foreground">
            {product.name}
          </p>
          {product.seller?.name && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              {product.seller.avatar_url ? (
                <img
                  src={product.seller.avatar_url}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="size-4 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex size-4 shrink-0 items-center justify-center rounded-full bg-primary text-[8px] font-semibold text-primary-foreground"
                >
                  {product.seller.name.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="truncate">by {product.seller.name}</span>
            </p>
          )}
          {product.review_count > 0 ? (
            <p className="flex items-center gap-1 text-sm text-muted-foreground">
              <Star
                className="size-4 fill-amber-400 text-amber-400"
                aria-hidden="true"
              />
              {product.average_rating?.toFixed(1)} ({product.review_count})
              {product.sold_count > 0 && ` · ${formatSold(product.sold_count)}`}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              {product.sold_count > 0
                ? formatSold(product.sold_count)
                : 'No reviews yet'}
            </p>
          )}
          <p className="flex flex-wrap items-baseline gap-2">
            <span className="text-base font-bold text-buy">
              {formatPrice(now)}
            </span>
            {before != null && (
              <span className="text-sm text-muted-foreground line-through">
                {formatPrice(before)}
              </span>
            )}
          </p>
        </div>
      </Link>
      {loggedIn && (
        <button
          type="button"
          aria-label="Toggle wishlist"
          onClick={toggleWishlist}
          className="absolute right-2 top-2 flex size-11 items-center justify-center rounded-full bg-card shadow"
        >
          <Heart
            className={cn(
              'size-4',
              wishlisted
                ? 'fill-destructive text-destructive'
                : 'text-muted-foreground',
            )}
          />
        </button>
      )}
    </div>
  );
};
