import { Link } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { buttonVariants } from '@/components/ui/button';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import { useCart } from '@/features/cart/api/cart';
import { CartRow } from '@/features/cart/components/cart-row';
import { cn } from '@/utils/cn';
import { formatPrice } from '@/utils/format';

const CartRoute = () => {
  const cartQuery = useCart();
  const cart = cartQuery.data;
  const items = cart?.items ?? [];
  const hasUnavailable = items.some((item) => item.unavailable);

  return (
    <ContentLayout title="Cart">
      <Head title="Cart" />
      <QueryState
        isLoading={cartQuery.isLoading}
        isError={cartQuery.isError}
        onRetry={() => cartQuery.refetch()}
        loadingLabel="Loading cart"
        errorMessage="Could not load your cart."
      />
      {!cartQuery.isLoading && !cartQuery.isError && items.length === 0 && (
        <div className="rounded border bg-card p-8 text-center">
          <p className="font-medium">Your cart is empty</p>
          <Link
            to={paths.products.getHref()}
            className="mt-2 inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4 hover:no-underline"
          >
            Browse products
          </Link>
        </div>
      )}

      <ul aria-label="Cart items" className="space-y-3">
        {items.map((item) => (
          <CartRow key={item.id} item={item} />
        ))}
      </ul>

      {items.length > 0 && (
        <div className="sticky bottom-0 z-10 -mx-4 mt-4 flex items-center justify-between gap-3 border-t bg-card px-4 py-3 sm:mx-0 sm:rounded-lg sm:border sm:p-4">
          <div>
            {!!cart?.bundle_discount && (
              <p className="text-sm text-buy">
                Bundle deal: -{formatPrice(cart.bundle_discount)}
              </p>
            )}
            <p className="font-semibold">
              Total:{' '}
              <span className="font-display text-lg font-bold text-buy">
                {formatPrice(cart?.total)}
              </span>
            </p>
          </div>
          {hasUnavailable ? (
            <p role="alert" className="text-sm text-destructive">
              Remove unavailable items to continue.
            </p>
          ) : (
            <Link
              to={paths.app.checkout.getHref()}
              className={cn(
                buttonVariants({ variant: 'buy' }),
                'shrink-0 px-8 text-base',
              )}
            >
              Checkout
            </Link>
          )}
        </div>
      )}
    </ContentLayout>
  );
};

export default CartRoute;
