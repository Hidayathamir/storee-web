import { useQueryClient } from '@tanstack/react-query';
import { SearchX } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useLocation } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button, buttonVariants } from '@/components/ui/button';
import { ConfirmationDialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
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
import { BuyAgain } from '@/features/orders/components/buy-again';
import { OrderReturn } from '@/features/orders/components/order-return';
import {
  OrderSteps,
  orderStatusLabel,
} from '@/features/orders/components/order-status';
import {
  DEFAULT_PAYMENT_METHOD,
  PaymentMethods,
} from '@/features/orders/components/payment-methods';
import { ShipmentTracking } from '@/features/orders/components/shipment-tracking';
import { ShipOrderForm } from '@/features/seller/components/ship-order-form';
import { ApiError } from '@/lib/api-client';
import { useUser } from '@/lib/auth';
import { formatPrice, formatDate } from '@/utils/format';
import { itemName } from '@/utils/item-name';
import { toId } from '@/utils/to-id';

const REFUND_REASONS: Record<string, string> = {
  late_payment: 'the payment came after the deadline.',
  not_shipped: 'the seller did not ship in time.',
  returned: 'the return was approved.',
  shop_closed: 'the shop is closed.',
  buyer_cancelled: 'the order was cancelled before it was shipped.',
};

const OrderDetailRoute = () => {
  const { orderId: oid } = useParams();
  const location = useLocation();
  const orderId = toId(oid ?? location.pathname.split('/').pop());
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
  const [method, setMethod] = useState(DEFAULT_PAYMENT_METHOD);

  const order = orderQuery.data;
  const shipment = shipmentQuery.data;
  const userQuery = useUser();
  // The reason the ship form is gated by item seller_id is because the backend rejects shipment creation by non-owner buyers, so showing it to them only produces errors.
  const isAdmin = !!userQuery.data?.is_admin;
  const isSeller =
    !!userQuery.data?.id &&
    !!order?.items?.some((i) => i.seller_id === userQuery.data?.id);
  const canShip = isAdmin || isSeller;
  // The reason only the buyer gets the pay, cancel and receipt buttons is because sellers can open this page too.
  const isBuyer = order?.user_id === userQuery.data?.id;
  const shopId = order?.seller?.id;
  const chatWith =
    shopId && order && shopId !== order.user_id
      ? isBuyer
        ? { id: shopId, role: 'seller' }
        : shopId === userQuery.data?.id
          ? { id: order.user_id, role: 'buyer' }
          : undefined
      : undefined;
  const others =
    order?.checkout?.order_ids.filter((id) => id !== order.id) ?? [];
  const queryClient = useQueryClient();

  const handlePay = async () => {
    if (!order) return;
    setPaying(true);
    try {
      const payment = await pay.mutateAsync({
        id: order.id,
        method,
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

  if (!orderId || (orderQuery.error as ApiError | null)?.status === 404)
    return (
      <ContentLayout title="Order">
        <EmptyState
          icon={SearchX}
          title="We cannot find this order"
          hint="The link is wrong, or the order belongs to another account."
        >
          <Link to={paths.app.orders.getHref()} className={buttonVariants()}>
            See my orders
          </Link>
        </EmptyState>
      </ContentLayout>
    );
  if (orderQuery.isLoading || orderQuery.isLoadingError) {
    return (
      <ContentLayout title="Order">
        <QueryState
          isLoading={orderQuery.isLoading}
          isError={orderQuery.isLoadingError}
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

  const deadline = formatDate(order.expires_at);
  const cancelText =
    order.status === 'paid'
      ? `You get ${formatPrice(order.total)} back. The seller did not ship it yet.`
      : others.length > 0
        ? `One payment covers ${others.length + 1} orders. This cancels all of them.`
        : 'You did not pay yet, so you lose no money.';
  const canReceive =
    isBuyer &&
    ['shipped', 'return_requested', 'return_disputed'].includes(order.status);

  return (
    <ContentLayout title={`Order #${order.id}`}>
      <Head title={`Order #${order.id}`} />
      <div className="space-y-4">
        <div className="space-y-4 rounded-lg border bg-card p-4">
          <OrderSteps status={order.status} request={order.return_request} />
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm">
              Status: <strong>{orderStatusLabel(order.status)}</strong>
            </p>
            {isBuyer && order.status === 'pending_payment' && !expired && (
              <>
                <span className="text-xs text-muted-foreground">
                  Pay before {deadline}
                </span>
                <Button variant="buy" isLoading={paying} onClick={handlePay}>
                  Pay now
                </Button>
              </>
            )}
            {isBuyer && ['pending_payment', 'paid'].includes(order.status) && (
              <ConfirmationDialog
                title="Cancel this order?"
                body={cancelText}
                cancelButtonText="Keep order"
                isDone={cancel.isSuccess}
                triggerButton={
                  <Button size="sm" variant="outline">
                    Cancel order
                  </Button>
                }
                confirmButton={
                  <Button
                    variant="destructive"
                    isLoading={cancel.isPending}
                    onClick={() => cancel.mutate(order.id)}
                  >
                    Yes, cancel
                  </Button>
                }
              />
            )}
            {canReceive && (
              <ConfirmationDialog
                icon="info"
                title="Did you receive everything?"
                body="The seller gets the money, and you cannot ask for a return after this."
                cancelButtonText="Not yet"
                isDone={complete.isSuccess}
                triggerButton={
                  <Button
                    size="sm"
                    variant={order.return_request ? 'outline' : 'default'}
                  >
                    Confirm receipt
                  </Button>
                }
                confirmButton={
                  <Button
                    isLoading={complete.isPending}
                    onClick={() => complete.mutate(order.id)}
                  >
                    Yes, I have it
                  </Button>
                }
              />
            )}
            {isBuyer &&
              ['completed', 'cancelled', 'refunded'].includes(order.status) && (
                <BuyAgain order={order} />
              )}
            {chatWith && (
              <Link
                to={paths.app.chat.getHref(
                  chatWith.id,
                  isBuyer ? order.items[0]?.product_id : undefined,
                )}
                className="inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4 hover:no-underline"
              >
                Chat with {chatWith.role}
              </Link>
            )}
            <Link
              to={
                isBuyer
                  ? paths.app.orders.getHref()
                  : isSeller
                    ? paths.app.sellerOrders.getHref()
                    : paths.app.adminOrders.getHref()
              }
              className="inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4 hover:no-underline"
            >
              ← All orders
            </Link>
          </div>
        </div>

        {isBuyer && order.status === 'pending_payment' && !expired && (
          <section className="rounded border bg-card p-4">
            <h2 className="mb-2 font-semibold">Payment</h2>
            <PaymentMethods value={method} onChange={setMethod} />
          </section>
        )}
        {order.status === 'paid' && canShip && (
          <section className="space-y-3 rounded border border-primary bg-card p-4">
            <h2 className="font-semibold">Ship this order</h2>
            <p className="text-sm text-muted-foreground">
              Send it before {deadline}. After that, the order is cancelled and
              the buyer gets a refund.
            </p>
            <ShipOrderForm
              orderId={order.id}
              courier={`${order.shipping_courier} ${order.shipping_service}`.trim()}
            />
          </section>
        )}
        {order.status === 'paid' && isBuyer && (
          <p className="text-sm text-muted-foreground">
            Paid — waiting for the seller to ship before {deadline}. Without a
            shipment you get a refund.
          </p>
        )}
        {canReceive && (
          <p className="text-sm text-muted-foreground">
            Confirm only when you have the goods. Then the seller gets the
            money, and you cannot ask for a return.
            {order.status === 'shipped' &&
              ` The order completes by itself on ${deadline}.`}
          </p>
        )}
        {order.refund && (
          <section className="rounded border bg-card p-4 text-sm">
            <h2 className="font-semibold">Refund</h2>
            <p className="mt-1">
              {formatPrice(order.refund.amount)} went back to{' '}
              {isBuyer ? 'you' : 'the buyer'}:{' '}
              {REFUND_REASONS[order.refund.reason] ?? order.refund.reason}
            </p>
          </section>
        )}
        <OrderReturn
          key={order.status}
          order={order}
          isBuyer={isBuyer}
          isSeller={isSeller}
          isAdmin={isAdmin}
        />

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
                    className="inline-flex min-h-11 items-center text-primary underline underline-offset-4 hover:no-underline"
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
              Sold by{' '}
              <Link
                to={paths.shop.getHref(order.seller.id)}
                className="inline-flex min-h-11 items-center text-primary underline underline-offset-4 hover:no-underline"
              >
                {order.seller.name || order.seller.username}
              </Link>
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
                    {itemName(i)} ×&nbsp;{i.quantity}
                    {isBuyer && order.status === 'completed' && (
                      <Link
                        to={`${paths.product.getHref(i.product_id)}#reviews`}
                        className="flex min-h-11 items-center text-primary underline underline-offset-4 hover:no-underline"
                      >
                        Write a review
                      </Link>
                    )}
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
            {!!order.bundle_discount && (
              <p className="flex justify-between">
                <span>Bundle deal</span>
                <span>-{formatPrice(order.bundle_discount)}</span>
              </p>
            )}
            {order.discount_amount > 0 && (
              <p className="flex justify-between">
                <span>Discount</span>
                <span>-{formatPrice(order.discount_amount)}</span>
              </p>
            )}
            <p className="flex justify-between">
              <span>
                Shipping
                {order.shipping_courier &&
                  ` (${order.shipping_courier} ${order.shipping_service})`}
              </span>
              <span>{formatPrice(order.shipping_cost)}</span>
            </p>
            {order.shipping_discount > 0 && (
              <p className="flex justify-between">
                <span>Free shipping</span>
                <span>-{formatPrice(order.shipping_discount)}</span>
              </p>
            )}
            <p className="flex justify-between font-semibold">
              <span>Total</span>
              <span>{formatPrice(order.total)}</span>
            </p>
            {isSeller && !isBuyer && (
              <p className="flex justify-between text-muted-foreground">
                <span>The shop gets</span>
                <span>
                  {formatPrice(
                    ['cancelled', 'refunded'].includes(order.status)
                      ? 0
                      : order.seller_amount,
                  )}
                </span>
              </p>
            )}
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
          <ShipmentTracking
            shipment={shipment}
            isReceived={order.status === 'completed'}
          />
        )}
      </div>
    </ContentLayout>
  );
};

export default OrderDetailRoute;
