import { useMemo, useState } from 'react';
import { Link } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import { useOrders } from '@/features/orders/api/orders';
import { OrderCard } from '@/features/orders/components/order-card';
import { orderStatusLabel } from '@/features/orders/components/order-status';

const OrdersRoute = () => {
  const ordersQuery = useOrders();
  const orders = useMemo(
    () => ordersQuery.data?.pages.flatMap((p) => p.items) ?? [],
    [ordersQuery.data],
  );
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // The reason filtering happens client-side is because the counts on the chips must reflect all loaded orders, not only the current server-filtered page.
  const statusCounts = useMemo(() => {
    const counts = new Map<string, number>();
    orders.forEach((o) =>
      counts.set(o.status, (counts.get(o.status) ?? 0) + 1),
    );
    return counts;
  }, [orders]);
  const visibleOrders =
    statusFilter === 'all'
      ? orders
      : orders.filter((o) => o.status === statusFilter);
  const filterOptions = [
    { value: 'all', label: `All (${orders.length})` },
    ...[...statusCounts.entries()].map(([status, count]) => ({
      value: status,
      label: `${orderStatusLabel(status)} (${count})`,
    })),
  ];

  return (
    <ContentLayout title="Orders">
      <Head title="Orders" />
      <QueryState
        isLoading={ordersQuery.isLoading}
        isError={ordersQuery.isError}
        onRetry={() => ordersQuery.refetch()}
        loadingLabel="Loading orders"
        errorMessage="Could not load your orders."
      />
      {!ordersQuery.isLoading &&
        !ordersQuery.isError &&
        orders.length === 0 && (
          <div className="rounded border bg-card p-8 text-center">
            <p className="font-medium">No orders yet</p>
            <Link
              to={paths.products.getHref()}
              className="mt-2 inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4 hover:no-underline"
            >
              Start shopping
            </Link>
          </div>
        )}
      {orders.length > 0 && (
        <div
          className="mb-4 flex gap-2 overflow-x-auto pb-1"
          role="group"
          aria-label="Filter orders by status"
        >
          {filterOptions.map((opt) => (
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
      )}
      <div className="flex flex-col gap-3">
        {visibleOrders.map((o) => (
          <OrderCard
            key={o.id}
            order={o}
            note={`${o.seller ? `${o.seller.name || o.seller.username} · ` : ''}${o.voucher_code ? `voucher ${o.voucher_code} · ` : ''}`}
          >
            <p className="truncate text-sm">
              {o.items.map((i) => i.product_name).join(', ')}
            </p>
          </OrderCard>
        ))}
      </div>
      {visibleOrders.length === 0 && orders.length > 0 && (
        <p className="text-sm text-muted-foreground">
          No orders with this status.
        </p>
      )}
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

export default OrdersRoute;
