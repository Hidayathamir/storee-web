import { Link } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import {
  useCart,
  useRemoveCartItem,
  useUpdateCartItem,
} from '@/features/cart/api/cart';
import { formatPrice } from '@/utils/format';

const CartRoute = () => {
  const cartQuery = useCart();
  const updateItem = useUpdateCartItem();
  const removeItem = useRemoveCartItem();
  const cart = cartQuery.data;
  const items = cart?.items ?? [];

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
            className="mt-2 inline-flex min-h-11 items-center text-sm text-primary hover:underline"
          >
            Browse products
          </Link>
        </div>
      )}

      <div className="space-y-3">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-3 rounded border bg-card p-3"
          >
            <div>
              <p className="text-sm font-medium">{item.product_name}</p>
              <p className="text-xs text-muted-foreground">
                {item.variant_sku}
                {item.options?.length
                  ? ` · ${item.options.map((o) => `${o.name}: ${o.value}`).join(', ')}`
                  : ''}
              </p>
              <p className="text-sm">
                {formatPrice(item.flash_sale_price ?? item.price)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={item.stock || undefined}
                key={`${item.id}-${item.quantity}`}
                defaultValue={item.quantity}
                aria-label="Quantity"
                className="w-16 rounded border px-2 py-1 text-sm"
                onBlur={(e) => {
                  let qty = Number(e.target.value);
                  if (!Number.isFinite(qty) || qty < 1) qty = 1;
                  if (item.stock > 0) qty = Math.min(qty, item.stock);
                  if (qty !== item.quantity)
                    updateItem.mutate({ id: item.id, quantity: qty });
                }}
              />
              <span className="w-24 text-right text-sm font-medium">
                {formatPrice(item.subtotal)}
              </span>
              <Button
                size="sm"
                variant="destructive"
                isLoading={removeItem.isPending}
                onClick={() => removeItem.mutate(item.id)}
              >
                Remove
              </Button>
            </div>
          </div>
        ))}
      </div>

      {items.length > 0 && (
        <div className="mt-6 flex items-center justify-between rounded border bg-card p-4">
          <p className="font-semibold">Total: {formatPrice(cart?.total)}</p>
          <Link to={paths.app.checkout.getHref()}>
            <Button>Checkout</Button>
          </Link>
        </div>
      )}
    </ContentLayout>
  );
};

export default CartRoute;
