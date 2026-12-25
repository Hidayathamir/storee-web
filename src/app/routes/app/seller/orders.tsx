import { useState } from 'react';
import { Link } from 'react-router';

import { orderStatusLabel } from '@/app/routes/app/store/orders';
import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import { useOrders } from '@/features/orders/api/orders';
import { useUser } from '@/lib/auth';
import type { Order } from '@/types/api';
import { formatPrice } from '@/utils/format';

const SellerOrderRow = ({ order }: { order: Order }) => (
  <Link
    to={paths.app.order.getHref(order.id)}
    className="flex items-center justify-between rounded border bg-card p-4 hover:shadow-sm"
  >
    <div className="flex min-w-0 flex-1 items-center gap-3">
      {order.items[0]?.image_url ? (
        <img
          src={order.items[0].image_url}
          alt=""
          loading="lazy"
          decoding="async"
          className="size-12 shrink-0 rounded-md object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className="flex size-12 shrink-0 items-center justify-center rounded-md bg-muted text-[10px] text-muted-foreground"
        >
          No image
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          Order #{order.id} · {orderStatusLabel(order.status)}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {order.items.length} item(s) ·{' '}
          {new Date(order.created_at).toLocaleString()}
        </p>
        <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
          {order.items.map((i) => (
            <li key={i.id} className="truncate">
              {i.product_name} ({i.variant_sku}) × {i.quantity}
            </li>
          ))}
        </ul>
      </div>
      {order.items.length > 1 && (
        <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
          +{order.items.length - 1}
        </span>
      )}
    </div>
    <p className="shrink-0 text-sm font-semibold">{formatPrice(order.total)}</p>
  </Link>
);

const STATUS_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'paid', label: 'Paid' },
  { value: 'pending_payment', label: 'Pending payment' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
] as const;

const SellerOrdersRoute = () => {
  const userQuery = useUser();
  const sellerId = userQuery.data?.id;
  const [statusFilter, setStatusFilter] = useState<string>('all');
  // The reason status goes to the server here is because the seller scope endpoint accepts a status parameter, unlike the buyer list.
  const ordersQuery = useOrders({
    params: {
      seller_id: sellerId,
      status: statusFilter === 'all' ? undefined : statusFilter,
    },
    queryConfig: { enabled: !!sellerId },
  });
  const orders = ordersQuery.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <ContentLayout title="Seller orders">
      <Head title="Seller orders" />
      <QueryState
        isLoading={ordersQuery.isLoading}
        isError={ordersQuery.isError}
        onRetry={() => ordersQuery.refetch()}
        loadingLabel="Loading seller orders"
        errorMessage="Could not load your seller orders."
      />
      <div
        className="mb-4 flex gap-2 overflow-x-auto pb-1"
        role="group"
        aria-label="Filter seller orders by status"
      >
        {STATUS_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setStatusFilter(opt.value)}
            aria-pressed={statusFilter === opt.value}
            className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-sm ${
              statusFilter === opt.value
                ? 'border-primary bg-primary text-primary-foreground'
                : 'bg-card'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
      {!ordersQuery.isLoading &&
        !ordersQuery.isError &&
        orders.length === 0 && (
          <div className="rounded border bg-card p-8 text-center">
            <p className="font-medium">No orders contain your products yet</p>
          </div>
        )}
      <div className="flex flex-col gap-3">
        {orders.map((o) => (
          <SellerOrderRow key={o.id} order={o} />
        ))}
      </div>
      {ordersQuery.hasNextPage && (
        <div className="mt-6 text-center">
          <Button
            type="button"
            variant="outline"
            isLoading={ordersQuery.isFetchingNextPage}
            onClick={() => ordersQuery.fetchNextPage()}
          >
            Load more
          </Button>
        </div>
      )}
    </ContentLayout>
  );
};

export default SellerOrdersRoute;
