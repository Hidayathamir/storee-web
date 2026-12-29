import { ReactNode, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { orderStatusLabel } from '@/app/routes/app/store/orders';
import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import {
  OrdersParams,
  useOrders,
  useSellerBalance,
} from '@/features/orders/api/orders';
import { useUser } from '@/lib/auth';
import type { Order } from '@/types/api';
import { formatPrice } from '@/utils/format';

const OrderRow = ({ order }: { order: Order }) => (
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
          <div className="rounded border bg-card p-8 text-center">
            <p className="font-medium">{empty}</p>
          </div>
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

const Balance = () => {
  const { data } = useSellerBalance();
  if (!data) return null;
  return (
    <dl className="mb-4 grid gap-3 sm:grid-cols-2">
      <div className="rounded border bg-card p-4">
        <dt className="text-sm text-muted-foreground">Held by the platform</dt>
        <dd className="text-lg font-semibold">{formatPrice(data.held)}</dd>
        <dd className="text-xs text-muted-foreground">
          Yours when the buyer confirms the receipt, or 7 days after shipping.
        </dd>
      </div>
      <div className="rounded border bg-card p-4">
        <dt className="text-sm text-muted-foreground">Released to you</dt>
        <dd className="text-lg font-semibold">{formatPrice(data.released)}</dd>
      </div>
    </dl>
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
      <Balance />
    </OrderList>
  );
};

export default SellerOrdersRoute;
