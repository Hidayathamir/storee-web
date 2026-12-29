import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams, useLocation } from 'react-router';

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
  const canShip =
    !!userQuery.data?.is_admin ||
    (!!userQuery.data?.id &&
      !!order?.items?.some((i) => i.seller_id === userQuery.data?.id));
  // The reason only the buyer gets the pay, cancel and receipt buttons is because sellers can open this page too.
  const isBuyer = order?.user_id === userQuery.data?.id;
  const others =
    order?.checkout?.order_ids.filter((id) => id !== order.id) ?? [];
  const queryClient = useQueryClient();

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
      // The reason a failure also refreshes is because it often means that the order changed in another tab.
      await queryClient.invalidateQueries({ queryKey: ['order'] });
      await queryClient.invalidateQueries({ queryKey: ['orders'] });
      setPaying(false);
    }
  };

  const handleCancel = () => {
    if (!order) return;
    if (
      others.length > 0 &&
      !window.confirm(
        `One payment covers ${others.length + 1} orders. Cancel all of them?`,
      )
    )
      return;
    cancel.mutate(order.id);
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
          {isBuyer && order.status === 'pending_payment' && !expired && (
            <>
              <span className="text-xs text-muted-foreground">
                Pay before {new Date(order.expires_at).toLocaleString()}
              </span>
              <Button size="sm" isLoading={paying} onClick={handlePay}>
                Pay now
              </Button>
            </>
          )}
          {isBuyer && order.status === 'pending_payment' && (
            <Button
              size="sm"
              variant="outline"
              isLoading={cancel.isPending}
              onClick={handleCancel}
            >
              Cancel order
            </Button>
          )}
          {isBuyer && order.status === 'shipped' && (
            <Button
              size="sm"
              isLoading={complete.isPending}
              onClick={() => complete.mutate(order.id)}
            >
              Confirm receipt
            </Button>
          )}
          <Link
            to={
              isBuyer
                ? paths.app.orders.getHref()
                : paths.app.sellerOrders.getHref()
            }
            className="inline-flex min-h-11 items-center text-sm text-primary hover:underline"
          >
            ← All orders
          </Link>
        </div>

        {others.length > 0 && order.checkout && (
          <section className="rounded border bg-card p-4 text-sm">
            <h2 className="font-semibold">Paid together</h2>
            <p className="mt-1">
              One payment of {formatPrice(order.checkout.total)} covers this
              order and:
            </p>
            <ul className="flex flex-wrap gap-x-4">
              {others.map((id) => (
                <li key={id}>
                  <Link
                    to={paths.app.order.getHref(id)}
                    className="inline-flex min-h-11 items-center text-primary hover:underline"
                  >
                    Order #{id}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="rounded border bg-card p-4">
          <h2 className="font-semibold">Items</h2>
          {order.seller && (
            <p className="text-sm text-muted-foreground">
              Sold by {order.seller.name || order.seller.username}
            </p>
          )}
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

        {order.delivery_address && (
          <section className="rounded border bg-card p-4 text-sm">
            <h2 className="font-semibold">Deliver to</h2>
            <p className="mt-1">
              <strong>{order.delivery_address.recipient_name}</strong> ·{' '}
              {order.delivery_address.phone}
              <br />
              {order.delivery_address.detail}, {order.delivery_address.district}
              , {order.delivery_address.city}, {order.delivery_address.province}{' '}
              {order.delivery_address.postal_code}
            </p>
          </section>
        )}

        {shipment && shipment.id > 0 && (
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
        {order.status === 'paid' && canShip && (
          <ShipOrderForm orderId={order.id} />
        )}
        {order.status === 'paid' && isBuyer && (
          <p className="text-sm text-muted-foreground">
            Paid — waiting for the seller to ship.
          </p>
        )}
      </div>
    </ContentLayout>
  );
};

export default OrderDetailRoute;
