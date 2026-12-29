import { Package } from 'lucide-react';
import { useEffect, useRef, ReactNode, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import { OrdersParams, useOrders } from '@/features/orders/api/orders';
import { OrderCard } from '@/features/orders/components/order-card';
import { orderStatusLabel } from '@/features/orders/components/order-status';
import { Balance } from '@/features/payouts/components/balance';
import { useUser } from '@/lib/auth';
import type { Order } from '@/types/api';

const OrderRow = ({ order }: { order: Order }) => (
  <OrderCard order={order}>
    <ul className="mt-1 space-y-0.5 text-sm">
      {order.items.map((i) => (
        <li key={i.id} className="truncate">
          {i.product_name} ({i.variant_sku}) × {i.quantity}
        </li>
      ))}
    </ul>
  </OrderCard>
);

const STATUSES = [
  'paid',
  'pending_payment',
  'shipped',
  'return_requested',
  'return_disputed',
  'completed',
  'cancelled',
  'refunded',
];

type OrderListProps = {
  title: string;
  empty: string;
  params: Omit<OrdersParams, 'cursor' | 'status'>;
  enabled?: boolean;
  initialStatus?: string;
  children?: ReactNode;
};

export const OrderList = ({
  title,
  empty,
  params,
  enabled = true,
  initialStatus = 'all',
  children,
}: OrderListProps) => {
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const chosen = useRef<HTMLButtonElement>(null);
  // The reason the page scrolls the filters is because the first filter of an admin is outside the screen of a phone.
  useEffect(() => {
    const row = chosen.current?.parentElement;
    if (row) row.scrollLeft = chosen.current!.offsetLeft - row.offsetLeft - 16;
  }, []);
  // The reason status goes to the server here is because these lists can be long, unlike the buyer list.
  const ordersQuery = useOrders({
    params: {
      ...params,
      status: statusFilter === 'all' ? undefined : statusFilter,
    },
    queryConfig: { enabled },
  });
  const orders = ordersQuery.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <ContentLayout title={title}>
      <Head title={title} />
      {children}
      <QueryState
        isLoading={ordersQuery.isLoading}
        isError={ordersQuery.isError}
        onRetry={() => ordersQuery.refetch()}
        loadingLabel={`Loading ${title.toLowerCase()}`}
        errorMessage={`Could not load ${title.toLowerCase()}.`}
      />
      <div
        className="mb-4 flex gap-2 overflow-x-auto pb-1"
        role="group"
        aria-label={`Filter ${title.toLowerCase()} by status`}
      >
        {['all', ...STATUSES].map((status) => (
          <button
            key={status}
            type="button"
            ref={statusFilter === status ? chosen : undefined}
            onClick={() => setStatusFilter(status)}
            aria-pressed={statusFilter === status}
            className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-sm ${
              statusFilter === status
                ? 'border-primary bg-primary text-primary-foreground'
                : 'bg-card'
            }`}
          >
            {status === 'all' ? 'All' : orderStatusLabel(status)}
          </button>
        ))}
      </div>
      {!ordersQuery.isLoading &&
        !ordersQuery.isError &&
        orders.length === 0 && (
          <EmptyState
            icon={Package}
            title={empty}
            hint="New orders show here."
          />
        )}
      <div className="flex flex-col gap-3">
        {orders.map((o) => (
          <OrderRow key={o.id} order={o} />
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

const SellerOrdersRoute = () => {
  const sellerId = useUser().data?.id;
  const status = useSearchParams()[0].get('status') ?? undefined;
  return (
    <OrderList
      key={status}
      title="Seller orders"
      empty="No orders contain your products yet"
      params={{ seller_id: sellerId }}
      enabled={!!sellerId}
      initialStatus={status}
    >
      <Balance>
        <Link
          to={paths.app.sellerPayouts.getHref()}
          className="mt-2 inline-flex min-h-11 shrink-0 items-center rounded-md border bg-card px-3 text-sm font-medium hover:bg-accent"
        >
          Pay out
        </Link>
      </Balance>
    </OrderList>
  );
};

export default SellerOrdersRoute;
