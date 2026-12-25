import { useState } from 'react';
import { Link, useNavigate, useParams, useLocation } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import {
  confirmPayment,
  useCancelOrder,
  useCompleteOrder,
  useOrder,
  usePayOrder,
  useShipment,
} from '@/features/orders/api/orders';
import { ShipOrderForm } from '@/features/seller/components/ship-order-form';
import { useUser } from '@/lib/auth';
import { formatPrice } from '@/utils/format';

import { orderStatusLabel } from './orders';

const OrderDetailRoute = () => {
  const navigate = useNavigate();
  const { orderId: oid } = useParams();
  const location = useLocation();
  const orderId = Number(oid ?? location.pathname.split('/').pop());
  const orderQuery = useOrder({ id: orderId });
  const shipmentQuery = useShipment({
    orderId,
    queryConfig: {
      enabled:
        !!orderQuery.data && orderQuery.data.status !== 'pending_payment',
    },
  });
  const pay = usePayOrder();
  const cancel = useCancelOrder();
  const complete = useCompleteOrder();
  const [paying, setPaying] = useState(false);

  const order = orderQuery.data;
  const shipment = shipmentQuery.data;
  const userQuery = useUser();
  // The reason the ship form is gated by item seller_id is because the backend rejects shipment creation by non-owner buyers, so showing it to them only produces errors.
  const isSellerOfOrder =
    !!userQuery.data?.id &&
    !!order?.items?.some((i) => i.seller_id === userQuery.data?.id);

  const handlePay = async () => {
    if (!order) return;
    setPaying(true);
    try {
      const payment = await pay.mutateAsync({
        id: order.id,
        method: 'mock_card',
      });
      if (payment.token)
        await confirmPayment({ id: payment.id, token: payment.token });
    } catch {
      // The reason there is no catch body is because api-client already shows the error toast.
    } finally {
      setPaying(false);
    }
  };

  if (orderQuery.isLoading || orderQuery.isError) {
    return (
      <ContentLayout title="Order">
        <QueryState
          isLoading={orderQuery.isLoading}
          isError={orderQuery.isError}
          onRetry={() => orderQuery.refetch()}
          loadingLabel="Loading order"
          errorMessage="Could not load this order."
        />
      </ContentLayout>
    );
  }
  if (!order)
    return <ContentLayout title="Order">Order not found.</ContentLayout>;

  const expired =
    new Date(order.expires_at).getTime() < Date.now() &&
    order.status === 'pending_payment';

  return (
    <ContentLayout title={`Order #${order.id}`}>
      <Head title={`Order #${order.id}`} />
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 rounded border bg-card p-4">
          <p className="text-sm">
            Status: <strong>{orderStatusLabel(order.status)}</strong>
          </p>
          {order.status === 'pending_payment' && !expired && (
            <>
              <span className="text-xs text-muted-foreground">
                Pay before {new Date(order.expires_at).toLocaleString()}
              </span>
              <Button size="sm" isLoading={paying} onClick={handlePay}>
                Pay now
              </Button>
            </>
          )}
          {order.status === 'pending_payment' && (
            <Button
              size="sm"
              variant="outline"
              isLoading={cancel.isPending}
              onClick={() => cancel.mutate(order.id)}
            >
              Cancel order
            </Button>
          )}
          {order.status === 'shipped' && (
            <Button
              size="sm"
              isLoading={complete.isPending}
              onClick={() => complete.mutate(order.id)}
            >
              Confirm receipt
            </Button>
          )}
          <Link
            to={paths.app.orders.getHref()}
            className="text-sm text-primary hover:underline"
          >
            ← All orders
          </Link>
        </div>

        <section className="rounded border bg-card p-4">
          <h2 className="font-semibold">Items</h2>
          <ul className="mt-2 space-y-2 text-sm">
            {order.items.map((i) => (
              <li
                key={i.id}
                className="flex items-center justify-between gap-3"
              >
                <span className="flex min-w-0 items-center gap-3">
                  {i.image_url ? (
                    <img
                      src={i.image_url}
                      alt=""
                      loading="lazy"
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
                  <span>
                    {i.product_name} ({i.variant_sku}) × {i.quantity}
                  </span>
                </span>
                <span>{formatPrice(i.subtotal)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 border-t pt-2 text-sm">
            <p className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatPrice(order.subtotal)}</span>
            </p>
            <p className="flex justify-between">
              <span>Discount</span>
              <span>-{formatPrice(order.discount_amount)}</span>
            </p>
            <p className="flex justify-between font-semibold">
              <span>Total</span>
              <span>{formatPrice(order.total)}</span>
            </p>
          </div>
        </section>

        {shipment && (
          <section className="rounded border bg-card p-4 text-sm">
            <h2 className="font-semibold">Shipment</h2>
            <p className="mt-1">
              {shipment.courier} {shipment.service} · Tracking:{' '}
              {shipment.tracking_number} · Status: {shipment.status}
            </p>
            {shipment.shipped_at && (
              <p>Shipped: {new Date(shipment.shipped_at).toLocaleString()}</p>
            )}
            {shipment.delivered_at && (
              <p>
                Delivered: {new Date(shipment.delivered_at).toLocaleString()}
              </p>
            )}
          </section>
        )}
        {order.status === 'paid' && isSellerOfOrder && (
          <ShipOrderForm orderId={order.id} />
        )}
        {order.status === 'paid' && (
          <p className="text-sm text-muted-foreground">
            Paid — waiting for the seller to ship.
          </p>
        )}
      </div>
      <button
        type="button"
        className="hidden"
        onClick={() => navigate(paths.app.orders.getHref())}
      />
    </ContentLayout>
  );
};

export default OrderDetailRoute;
