import { Link } from 'react-router';

import { Button, buttonVariants } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import { paths } from '@/config/paths';
import { useAddCartItem } from '@/features/cart/api/cart';
import { SaleTag } from '@/features/products/components/sale-tag';
import { WishlistItem } from '@/types/api';
import { cn } from '@/utils/cn';
import { formatPrice } from '@/utils/format';
import { salePrice } from '@/utils/sale-price';

import { useRemoveFromWishlist } from '../api/wishlist';

type WishlistCardProps = { item: WishlistItem; isOwn: boolean };

export const WishlistCard = ({ item, isOwn }: WishlistCardProps) => {
  const removeWish = useRemoveFromWishlist();
  const addCart = useAddCartItem();
  const notify = useNotifications((s) => s.addNotification);
  const { product } = item;
  const variants = product?.variants ?? [];
  const canBuy = !!product && product.status === 'active' && !isOwn;
  const isSoldOut = variants.every((variant) => variant.stock === 0);
  const { now, before, percent } = salePrice(product ?? {});

  return (
    <li className="relative flex flex-col overflow-hidden rounded-lg border bg-card shadow-sm">
      {product ? (
        <Link to={paths.product.getHref(product.id)} className="block">
          <div className="flex aspect-square items-center justify-center bg-muted">
            {product.images?.[0] ? (
              <img
                src={product.images[0]}
                alt={product.name}
                loading="lazy"
                decoding="async"
                className="size-full object-cover"
              />
            ) : (
              <span className="text-sm text-muted-foreground">No image</span>
            )}
          </div>
          {percent > 0 && (
            <SaleTag percent={percent} className="absolute left-0 top-2" />
          )}
          <div className="p-3">
            <p className="truncate text-sm font-medium">{product.name}</p>
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-bold text-buy">{formatPrice(now)}</span>
              {before != null && (
                <span className="text-xs text-muted-foreground line-through">
                  {formatPrice(before)}
                </span>
              )}
            </p>
          </div>
        </Link>
      ) : (
        <p className="p-3 text-sm">Product #{item.product_id} unavailable</p>
      )}
      <div className="mt-auto flex flex-col gap-1 px-3 pb-3">
        {canBuy && isSoldOut && (
          <p className="flex min-h-11 items-center justify-center text-sm text-muted-foreground">
            Sold out
          </p>
        )}
        {canBuy && !isSoldOut && variants.length === 1 && (
          <Button
            variant="buy"
            isLoading={addCart.isPending}
            onClick={() =>
              addCart.mutate(
                { variant_id: variants[0].id, quantity: 1 },
                {
                  onSuccess: () =>
                    notify({
                      type: 'success',
                      title: 'Added to cart',
                      message: product.name,
                    }),
                },
              )
            }
          >
            Add to cart
          </Button>
        )}
        {canBuy && !isSoldOut && variants.length > 1 && (
          <Link
            to={paths.product.getHref(product.id)}
            className={cn(buttonVariants({ variant: 'buy' }))}
          >
            Choose variant
          </Link>
        )}
        <Button
          size="sm"
          variant="ghost"
          className="text-muted-foreground"
          isLoading={removeWish.isPending}
          onClick={() => removeWish.mutate(item.product_id)}
        >
          Remove
        </Button>
      </div>
    </li>
  );
};
