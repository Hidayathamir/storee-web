import { keepPreviousData } from '@tanstack/react-query';
import { ShoppingCart, Store } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import { useCart, useCartPreview } from '@/features/cart/api/cart';
import { canBuy } from '@/features/cart/can-buy';
import { CartCheckbox } from '@/features/cart/components/cart-checkbox';
import { CartRow } from '@/features/cart/components/cart-row';
import type { CartItem } from '@/types/api';
import { cn } from '@/utils/cn';
import { formatPrice } from '@/utils/format';

const CartRoute = () => {
  const cartQuery = useCart();
  const cart = cartQuery.data;
  const items = cart?.items ?? [];
  const [skipped, setSkipped] = useState<number[]>([]);
  const free = items.filter(canBuy);
  const chosen = free.filter((item) => !skipped.includes(item.id));
  const chosenIds = chosen.map((item) => item.id);
  const choose = (list: CartItem[], isChosen: boolean) => {
    const ids = list.map((item) => item.id);
    setSkipped((old) => [
      ...old.filter((id) => !ids.includes(id)),
      ...(isChosen ? [] : ids),
    ]);
  };
  const isAll = chosen.length === free.length;
  // The reason this is not the same as all is because the total of the server also counts what is sold out.
  const isWhole =
    chosen.length === items.filter((item) => !item.unavailable).length;
  // The reason the server counts a part of the cart is because a bundle deal can need several products.
  const previewQuery = useCartPreview({
    itemIds: chosenIds,
    queryConfig: {
      enabled: !isWhole && chosen.length > 0,
      placeholderData: keepPreviousData,
    },
  });
  const price = isWhole
    ? cart
    : chosen.length > 0
      ? previewQuery.data
      : { total: 0, bundle_discount: 0 };
  const shops = [...new Set(items.map((item) => item.seller_id))].map((id) =>
    items.filter((item) => item.seller_id === id),
  );

  return (
    <ContentLayout title="Cart">
      <Head title="Cart" />
      <QueryState
        isLoading={cartQuery.isLoading}
        isError={cartQuery.isLoadingError}
        onRetry={() => cartQuery.refetch()}
        loadingLabel="Loading cart"
        errorMessage="Could not load your cart."
      />
      {!cartQuery.isLoading &&
        !cartQuery.isLoadingError &&
        items.length === 0 && (
          <EmptyState
            icon={ShoppingCart}
            title="Your cart is empty"
            hint="Add a product to buy it."
          >
            <Link to={paths.products.getHref()} className={buttonVariants()}>
              Browse products
            </Link>
          </EmptyState>
        )}

      <div className="min-h-[calc(100dvh-16rem)] space-y-3 empty:hidden sm:min-h-0">
        {shops.map((shopItems) => {
          const { seller_id, seller_name } = shopItems[0];
          const forSale = shopItems.filter(canBuy);
          return (
            <section
              key={seller_id}
              className="rounded-lg border bg-card pl-1 sm:pl-2"
            >
              <div className="flex min-h-12 items-center gap-1 text-sm">
                <CartCheckbox
                  label={`Buy everything from ${seller_name || 'this shop'}`}
                  checked={
                    forSale.length > 0 &&
                    forSale.every((item) => chosenIds.includes(item.id))
                  }
                  disabled={!forSale.length}
                  onChange={(isChosen) => choose(forSale, isChosen)}
                />
                <Store className="size-4 shrink-0" aria-hidden="true" />
                {seller_id ? (
                  <Link
                    to={paths.shop.getHref(seller_id)}
                    className="inline-flex min-h-11 min-w-0 items-center font-semibold hover:underline"
                  >
                    <span className="truncate">{seller_name}</span>
                  </Link>
                ) : (
                  <span className="font-semibold">Not for sale any more</span>
                )}
              </div>
              <ul aria-label={`Cart items of ${seller_name || 'closed shops'}`}>
                {shopItems.map((item) => (
                  <CartRow
                    key={item.id}
                    item={item}
                    isChosen={chosenIds.includes(item.id)}
                    onChoose={(isChosen) => choose([item], isChosen)}
                  />
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      {items.length > 0 && (
        <div className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-4 flex items-center gap-2 border-t bg-card py-3 pl-1 pr-4 sm:mx-0 sm:mb-0 sm:rounded-lg sm:border sm:p-4">
          <CartCheckbox
            label="Buy everything in the cart"
            checked={isAll && free.length > 0}
            disabled={!free.length}
            onChange={(isChosen) => choose(free, isChosen)}
          />
          <span aria-hidden="true" className="text-sm">
            All
          </span>
          <div className="ml-auto text-right">
            {!!price?.bundle_discount && (
              <p className="text-sm text-buy">
                Bundle deal:{' '}
                <span className="whitespace-nowrap">
                  -{formatPrice(price.bundle_discount)}
                </span>
              </p>
            )}
            <p className="font-semibold">
              Total:{' '}
              <span className="font-display text-lg font-bold text-buy">
                {formatPrice(price?.total)}
              </span>
            </p>
          </div>
          {chosen.length > 0 ? (
            <Link
              to={paths.app.checkout.getHref(chosenIds)}
              className={cn(
                buttonVariants({ variant: 'buy' }),
                'shrink-0 px-5 text-base sm:px-8',
              )}
            >
              Checkout ({chosen.length})
            </Link>
          ) : (
            <p className="max-w-32 text-sm text-muted-foreground">
              Choose what you want to buy.
            </p>
          )}
        </div>
      )}
    </ContentLayout>
  );
};

export default CartRoute;
