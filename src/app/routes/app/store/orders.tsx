import { Package } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { buttonVariants, Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import { useOrders } from '@/features/orders/api/orders';
import { OrderCard } from '@/features/orders/components/order-card';
import { orderStatusLabel } from '@/features/orders/components/order-status';

// The reason both open return steps share one chip is because a buyer looks for "my return", not for its step.
const groupOf = (status: string) =>
  status.startsWith('return_') ? 'returns' : status;
const groupLabel = (group: string) =>
  group === 'returns' ? 'Returns' : orderStatusLabel(group);

const OrdersRoute = () => {
  const ordersQuery = useOrders();
  const orders = useMemo(
    () => ordersQuery.data?.pages.flatMap((p) => p.items) ?? [],
    [ordersQuery.data],
  );
  const [searchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState<string>(
    searchParams.get('status') ?? 'all',
  );

  // The reason filtering happens client-side is because the counts on the chips must reflect all loaded orders, not only the current server-filtered page.
  const statusCounts = useMemo(() => {
    const counts = new Map<string, number>();
    orders.forEach((o) =>
      counts.set(groupOf(o.status), (counts.get(groupOf(o.status)) ?? 0) + 1),
    );
    return counts;
  }, [orders]);
  const visibleOrders =
    statusFilter === 'all'
      ? orders
      : orders.filter((o) => groupOf(o.status) === statusFilter);
  const chosen = useRef<HTMLButtonElement>(null);
  const hasOrders = orders.length > 0;
  // The reason the page scrolls the filters is because a link can choose one that is outside the screen of a phone.
  useEffect(() => {
    const row = chosen.current?.parentElement;
    if (row) row.scrollLeft = chosen.current!.offsetLeft - row.offsetLeft - 16;
  }, [hasOrders]);
  const filterOptions = [
    { value: 'all', label: `All (${orders.length})` },
    ...[...statusCounts.entries()].map(([status, count]) => ({
      value: status,
      label: `${groupLabel(status)} (${count})`,
    })),
    // The reason an empty status keeps its button is because a link can open this page with a status that no order has.
    ...(statusFilter === 'all' || statusCounts.has(statusFilter)
      ? []
      : [
          {
            value: statusFilter,
            label: `${groupLabel(statusFilter)} (0)`,
          },
        ]),
  ];

  return (
    <ContentLayout title="Orders">
      <Head title="Orders" />
      <QueryState
        isLoading={ordersQuery.isLoading}
        isError={ordersQuery.isLoadingError}
        onRetry={() => ordersQuery.refetch()}
        loadingLabel="Loading orders"
        errorMessage="Could not load your orders."
      />
      {!ordersQuery.isLoading &&
        !ordersQuery.isLoadingError &&
        orders.length === 0 && (
          <EmptyState
            icon={Package}
            title="No orders yet"
            hint="After you buy something, you can follow it here."
          >
            <Link to={paths.products.getHref()} className={buttonVariants()}>
              Start shopping
            </Link>
          </EmptyState>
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
              ref={statusFilter === opt.value ? chosen : undefined}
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
            note={
              o.seller ? `${o.seller.name || o.seller.username} · ` : undefined
            }
          >
            <p className="truncate text-sm">
              {o.items.map((i) => i.product_name).join(', ')}
            </p>
          </OrderCard>
        ))}
      </div>
      {visibleOrders.length === 0 && orders.length > 0 && (
        <EmptyState icon={Package} title="No orders with this status" />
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
