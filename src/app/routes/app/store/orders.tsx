import { Link } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { paths } from '@/config/paths';
import { useOrders } from '@/features/orders/api/orders';
import { formatPrice } from '@/utils/format';

export const orderStatusLabel = (status: string) =>
  ({
    pending_payment: 'Pending payment',
    paid: 'Paid',
    shipped: 'Shipped',
    delivered: 'Delivered',
    completed: 'Completed',
    cancelled: 'Cancelled',
    expired: 'Expired',
  })[status] ?? status;

const OrdersRoute = () => {
  const ordersQuery = useOrders();
  const orders = ordersQuery.data?.items ?? [];

  return (
    <ContentLayout title="Orders">
      <Head title="Orders" />
      {ordersQuery.isLoading && <p className="text-sm">Loading orders…</p>}
      {!ordersQuery.isLoading && orders.length === 0 && (
        <div className="rounded border bg-white p-8 text-center">
          <p className="font-medium">No orders yet</p>
          <Link
            to={paths.products.getHref()}
            className="mt-2 inline-block text-sm text-blue-600 hover:underline"
          >
            Start shopping
          </Link>
        </div>
      )}
      <div className="space-y-3">
        {orders.map((o) => (
          <Link
            key={o.id}
            to={paths.app.order.getHref(o.id)}
            className="flex items-center justify-between rounded border bg-white p-4 hover:shadow-sm"
          >
            <div>
              <p className="text-sm font-medium">
                Order #{o.id} · {orderStatusLabel(o.status)}
              </p>
              <p className="text-xs text-gray-500">
                {o.items.length} item(s) ·{' '}
                {new Date(o.created_at).toLocaleString()}
                {o.voucher_code ? ` · voucher ${o.voucher_code}` : ''}
              </p>
            </div>
            <p className="text-sm font-semibold">{formatPrice(o.total)}</p>
          </Link>
        ))}
      </div>
    </ContentLayout>
  );
};

export default OrdersRoute;
