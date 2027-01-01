import { keepPreviousData } from '@tanstack/react-query';
import { MapPin, Truck, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';
import { QueryState } from '@/components/ui/query-state';
import { Steps } from '@/components/ui/steps';
import { paths } from '@/config/paths';
import {
  useAddresses,
  useCreateAddress,
} from '@/features/addresses/api/addresses';
import {
  AddressFields,
  addressSchema,
} from '@/features/addresses/components/address-fields';
import {
  useCart,
  useCartPreview,
  useCartVouchers,
} from '@/features/cart/api/cart';
import { canBuy } from '@/features/cart/can-buy';
import {
  confirmPayment,
  useCreateOrder,
  usePayOrder,
} from '@/features/orders/api/orders';
import {
  DEFAULT_PAYMENT_METHOD,
  PaymentMethods,
} from '@/features/orders/components/payment-methods';
import { VoucherPicker } from '@/features/vouchers/components/voucher-picker';
import { ApiError } from '@/lib/api-client';
import { useUser } from '@/lib/auth';
import { CartVoucher, ShippingQuote } from '@/types/api';
import { cn } from '@/utils/cn';
import { formatPrice } from '@/utils/format';
import { itemName } from '@/utils/item-name';

const CHECKOUT_STEPS = [
  { name: 'Address', icon: MapPin },
  { name: 'Shipping', icon: Truck },
  { name: 'Payment', icon: Wallet },
];

const CheckoutRoute = () => {
  const navigate = useNavigate();
  const notify = useNotifications((s) => s.addNotification);
  const clearMessages = () => useNotifications.setState({ notifications: [] });
  const user = useUser().data;
  const cartQuery = useCart();
  const addressesQuery = useAddresses();
  const createAddress = useCreateAddress();
  const createOrder = useCreateOrder();
  const payOrder = usePayOrder();
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(
    null,
  );
  const [voucherCode, setVoucherCode] = useState('');
  const [shippingVoucherCode, setShippingVoucherCode] = useState('');
  const [debounced, setDebounced] = useState({ discount: '', shipping: '' });
  // The reason the voucher code is debounced is because firing preview on every keystroke hits the backend with invalid partial codes and spams error toasts.
  useEffect(() => {
    const t = setTimeout(
      () =>
        setDebounced({ discount: voucherCode, shipping: shippingVoucherCode }),
      500,
    );
    return () => clearTimeout(t);
  }, [voucherCode, shippingVoucherCode]);
  const [paying, setPaying] = useState(false);
  const [method, setMethod] = useState(DEFAULT_PAYMENT_METHOD);
  const [showAddressForm, setShowAddressForm] = useState(false);

  const addresses = addressesQuery.data ?? [];
  const [searchParams] = useSearchParams();
  const chosenIds = searchParams.get('items')?.split(',').map(Number);
  const items = (cartQuery.data?.items ?? []).filter(
    (item) => !chosenIds || chosenIds.includes(item.id),
  );
  const itemIds = items.map((item) => item.id);
  const hasUnavailable = !items.every(canBuy);
  const hasNoAddress = addressesQuery.isSuccess && addresses.length === 0;
  const isFormOpen = showAddressForm || hasNoAddress;
  const effectiveAddressId =
    selectedAddressId ??
    addresses.find((a) => a.is_default)?.id ??
    addresses[0]?.id;

  const vouchersQuery = useCartVouchers(hasUnavailable ? [] : itemIds);
  const toggleVoucher = (voucher: CartVoucher) => {
    const isShipping = voucher.discount_type === 'shipping';
    const set = isShipping ? setShippingVoucherCode : setVoucherCode;
    set((code) => (code === voucher.code ? '' : voucher.code));
  };

  const [couriers, setCouriers] = useState<Record<number, string>>({});
  const previewQuery = useCartPreview({
    voucherCode: debounced.discount,
    shippingVoucherCode: debounced.shipping,
    addressId: effectiveAddressId,
    shipping: Object.entries(couriers).map(([sellerId, code]) => ({
      seller_id: Number(sellerId),
      code,
    })),
    itemIds,
    queryConfig: {
      // The reason a cart with a sold-out item asks for no total is because the API refuses it, and the page already says what is wrong.
      enabled: !addressesQuery.isLoading && items.length > 0 && !hasUnavailable,
      placeholderData: keepPreviousData,
    },
  });
  // The reason the choice comes before the quote is because the radio button must react before the new price arrives.
  const courierOf = (quote: ShippingQuote) =>
    couriers[quote.seller_id] ?? quote.code;
  // The reason the button waits for the price is because the buyer must see the total before they pay it.
  const priceIsKnown =
    previewQuery.isSuccess &&
    !previewQuery.isFetching &&
    !previewQuery.isPlaceholderData &&
    voucherCode === debounced.discount &&
    shippingVoucherCode === debounced.shipping;

  // The reason the cart is checked is because the order can exist when only the answer got lost, and a buyer who does not know it orders again.
  const checkLostOrder = async () => {
    const cart = await cartQuery.refetch();
    if (cart.isError) {
      notify({
        type: 'warning',
        title: 'We do not know if your order arrived',
        message: 'Look at “My orders” before you order again.',
      });
      return;
    }
    if (cart.data?.items.some((item) => itemIds.includes(item.id))) return;
    clearMessages();
    notify({
      type: 'info',
      title: 'Your order arrived, but it is not paid',
      message: 'Open it to pay.',
    });
    navigate(paths.app.orders.getHref('pending_payment'));
  };

  const handlePlaceOrder = async () => {
    if (!effectiveAddressId) {
      setShowAddressForm(true);
      return;
    }
    setPaying(true);
    // The reason old messages go away is because an old error next to a new success confuses the buyer.
    clearMessages();
    const wasOnline = navigator.onLine;
    let created = false;
    try {
      const { orders } = await createOrder.mutateAsync({
        address_id: effectiveAddressId,
        voucher_code: voucherCode || undefined,
        shipping_voucher_code: shippingVoucherCode || undefined,
        shipping: previewQuery.data?.shipping.map((q) => ({
          seller_id: q.seller_id,
          code: q.code,
        })),
        item_ids: itemIds,
        expected_total: previewQuery.data?.total,
      });
      created = true;
      const payment = await payOrder.mutateAsync({
        id: orders[0].id,
        method,
      });
      if (payment.token) {
        await confirmPayment({ id: payment.id, token: payment.token });
        notify({
          type: 'success',
          title: 'Order placed',
          message:
            orders.length > 1
              ? `Payment confirmed for ${orders.length} orders, one per shop.`
              : 'Payment confirmed.',
        });
      } else {
        notify({
          type: 'success',
          title: 'Order placed',
          message: 'Order created. Payment pending.',
        });
      }
      navigate(
        orders.length > 1
          ? paths.app.orders.getHref()
          : paths.app.order.getHref(orders[0].id),
      );
    } catch (error) {
      if (!created && !(error as ApiError).status) {
        // The reason this stops without internet is because nothing was sent, so no order can exist.
        if (wasOnline) await checkLostOrder();
        return;
      }
      // The reason the cart loads again is because it must show what changed: a price, or a product that is sold out.
      await cartQuery.refetch();
      // The reason the buyer stays here is because the new total is on this page, and they only need to agree to it.
      if (
        !created &&
        (error as ApiError).reason === 'price changed during checkout'
      ) {
        await previewQuery.refetch();
        return;
      }
      // The reason this catch navigates on is because api-client already showed the error toast: a created order waits for payment, and a refused one needs a change in the cart.
      navigate(created ? paths.app.orders.getHref() : paths.app.cart.getHref());
    } finally {
      setPaying(false);
    }
  };

  // The reason the last step waits for the price is because the buyer can pay only when the courier of each shop has a price.
  const step = effectiveAddressId == null ? 0 : priceIsKnown ? 2 : 1;

  return (
    <ContentLayout title="Checkout">
      <Head title="Checkout" />
      <div className="mx-auto mb-6 max-w-xl">
        <Steps label="Checkout steps" steps={CHECKOUT_STEPS} current={step} />
      </div>
      <div className="lg:grid lg:grid-cols-3 lg:grid-rows-[auto_1fr] lg:gap-x-6">
        <div className="space-y-4 lg:col-span-2 lg:row-span-2">
          <section className="rounded border bg-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Delivery address</h2>
              {!hasNoAddress && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowAddressForm((v) => !v)}
                >
                  {showAddressForm ? 'Close' : 'Add address'}
                </Button>
              )}
            </div>

            {(addressesQuery.isLoading || addressesQuery.isLoadingError) && (
              <QueryState
                isLoading={addressesQuery.isLoading}
                isError={addressesQuery.isLoadingError}
                onRetry={() => addressesQuery.refetch()}
                loadingLabel="Loading addresses"
                errorMessage="Could not load your addresses."
                skeletonClassName="h-16 w-full"
                skeletonCount={1}
              />
            )}
            {hasNoAddress && (
              <p className="mt-2 text-sm text-muted-foreground">
                No saved address yet. Where do we send your order?
              </p>
            )}

            <div className="mt-3 space-y-2">
              {addresses.map((a) => (
                <label
                  key={a.id}
                  className={cn(
                    'flex cursor-pointer items-start gap-2 rounded border p-3 text-sm',
                    effectiveAddressId === a.id && 'border-primary bg-accent',
                  )}
                >
                  <span className="flex size-11 shrink-0 items-center justify-center">
                    <input
                      type="radio"
                      name="address"
                      checked={effectiveAddressId === a.id}
                      onChange={() => setSelectedAddressId(a.id)}
                      className="size-5 accent-primary"
                    />
                  </span>
                  <span>
                    <strong>{a.recipient_name}</strong> · {a.phone} ·{' '}
                    <span className="capitalize">{a.label}</span>
                    {a.is_default ? ' (default)' : ''}
                    <br />
                    {a.detail}, {a.district}, {a.city}, {a.province}{' '}
                    {a.postal_code}
                  </span>
                </label>
              ))}
            </div>

            {isFormOpen && (
              <div className="mt-4 border-t pt-4">
                <Form
                  schema={addressSchema}
                  options={{ defaultValues: { recipient_name: user?.name } }}
                  onSubmit={(values) =>
                    createAddress.mutate(
                      { ...values },
                      {
                        onSuccess: (saved) => {
                          setSelectedAddressId(saved.id);
                          setShowAddressForm(false);
                        },
                      },
                    )
                  }
                >
                  {(form) => (
                    <>
                      <AddressFields {...form} />
                      <Button
                        type="submit"
                        size="sm"
                        isLoading={createAddress.isPending}
                      >
                        Save address
                      </Button>
                    </>
                  )}
                </Form>
              </div>
            )}
          </section>

          <section className="rounded border bg-card p-4">
            <h2 className="font-semibold">Shipping</h2>
            {effectiveAddressId == null && !addressesQuery.isLoading && (
              <p className="mt-2 text-sm text-muted-foreground">
                Add a delivery address to see the shipping prices.
              </p>
            )}
            {previewQuery.data?.shipping.map((quote) => (
              <fieldset key={quote.seller_id} className="mt-3">
                <legend className="text-sm font-medium">
                  {quote.seller_name || 'Storee'} ·{' '}
                  {(quote.weight_grams / 1000).toLocaleString('id-ID')} kg
                </legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {quote.options.map((option) => (
                    <label
                      key={option.code}
                      className={cn(
                        'flex min-h-11 cursor-pointer items-center gap-2 rounded border p-3 text-sm',
                        courierOf(quote) === option.code &&
                          'border-primary bg-accent',
                      )}
                    >
                      <input
                        type="radio"
                        name={`shipping-${quote.seller_id}`}
                        checked={courierOf(quote) === option.code}
                        onChange={() =>
                          setCouriers((chosen) => ({
                            ...chosen,
                            [quote.seller_id]: option.code,
                          }))
                        }
                        className="size-5 accent-primary"
                      />
                      <span>
                        {option.courier} {option.service}
                        <br />
                        {formatPrice(option.cost)}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </section>

          <section className="rounded border bg-card p-4">
            <h2 className="font-semibold">Voucher</h2>
            <VoucherPicker
              vouchers={vouchersQuery.data?.items ?? []}
              chosen={[voucherCode, shippingVoucherCode]}
              onToggle={toggleVoucher}
            />
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <input
                aria-label="Voucher code (optional)"
                value={voucherCode}
                onChange={(e) => setVoucherCode(e.target.value)}
                placeholder="Voucher code (optional)"
                className="min-h-11 rounded-md border px-3 text-sm"
              />
              <input
                aria-label="Free shipping code (optional)"
                value={shippingVoucherCode}
                onChange={(e) => setShippingVoucherCode(e.target.value)}
                placeholder="Free shipping code (optional)"
                className="min-h-11 rounded-md border px-3 text-sm"
              />
            </div>
            {previewQuery.data && previewQuery.data.discount_amount > 0 && (
              <p className="mt-2 text-sm text-muted-foreground">
                Voucher applied — you save{' '}
                {formatPrice(previewQuery.data.discount_amount)}.
              </p>
            )}
            {previewQuery.data && previewQuery.data.shipping_discount > 0 && (
              <p className="mt-2 text-sm text-muted-foreground">
                Free shipping applied — you save{' '}
                {formatPrice(previewQuery.data.shipping_discount)}.
              </p>
            )}
            {previewQuery.isError && (
              <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-destructive">
                <p role="alert">
                  {debounced.discount || debounced.shipping
                    ? 'This voucher cannot be used. Change or remove it, or try again.'
                    : 'Could not calculate the total. Check your cart, or try again.'}
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => previewQuery.refetch()}
                >
                  Try again
                </Button>
              </div>
            )}
          </section>

          <section className="rounded border bg-card p-4">
            <h2 className="mb-2 font-semibold">Payment</h2>
            <PaymentMethods value={method} onChange={setMethod} />
          </section>
        </div>

        <aside className="mt-4 rounded-lg border bg-card p-4 lg:mt-0 lg:rounded-b-none lg:border-b-0">
          <h2 className="font-semibold">Order summary</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {items.map((i) => (
              <li
                key={i.id}
                className="flex items-center justify-between gap-3"
              >
                <span className="flex items-center gap-2">
                  {i.image_url ? (
                    <img
                      src={i.image_url}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="size-10 shrink-0 rounded object-cover"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="flex size-10 shrink-0 items-center justify-center rounded bg-muted"
                    />
                  )}
                  <span>
                    {itemName(i)} ×&nbsp;{i.quantity}
                  </span>
                </span>
                <span>{formatPrice(i.subtotal)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 border-t pt-3 text-sm">
            <p className="flex justify-between">
              <span>Subtotal</span>
              <span>
                {formatPrice(
                  previewQuery.data?.subtotal ??
                    items.reduce((sum, i) => sum + i.subtotal, 0),
                )}
              </span>
            </p>
            {!!previewQuery.data?.bundle_discount && (
              <p className="flex justify-between">
                <span>Bundle deal</span>
                <span>-{formatPrice(previewQuery.data.bundle_discount)}</span>
              </p>
            )}
            {!!previewQuery.data?.discount_amount && (
              <p className="flex justify-between">
                <span>Discount</span>
                <span>-{formatPrice(previewQuery.data.discount_amount)}</span>
              </p>
            )}
            <p className="flex justify-between">
              <span>Shipping</span>
              <span>
                {formatPrice(
                  effectiveAddressId == null
                    ? null
                    : previewQuery.data?.shipping_cost,
                )}
              </span>
            </p>
            {!!previewQuery.data?.shipping_discount && (
              <p className="flex justify-between">
                <span>Free shipping</span>
                <span>-{formatPrice(previewQuery.data.shipping_discount)}</span>
              </p>
            )}
          </div>
        </aside>
        <div className="sticky bottom-0 z-10 -mx-4 -mb-4 h-fit border-t bg-card px-4 py-3 sm:mx-0 sm:mb-0 sm:rounded-b-lg sm:border sm:p-4">
          <div className="flex items-center justify-between gap-3 lg:block">
            <p className="flex flex-col lg:flex-row lg:items-baseline lg:justify-between">
              <span className="text-sm font-semibold">Total</span>
              <span className="font-display text-xl font-bold text-buy">
                {formatPrice(previewQuery.data?.total)}
              </span>
            </p>
            <Button
              variant="buy"
              className="shrink-0 text-base lg:mt-3 lg:w-full"
              isLoading={paying}
              disabled={
                !items.length ||
                hasUnavailable ||
                effectiveAddressId == null ||
                !priceIsKnown
              }
              onClick={handlePlaceOrder}
            >
              Place order & pay
            </Button>
          </div>
          {hasUnavailable && (
            <p role="alert" className="mt-2 text-center text-sm">
              <Link
                to={paths.app.cart.getHref()}
                className="inline-flex min-h-11 items-center text-destructive underline underline-offset-4 hover:no-underline"
              >
                Something is sold out or no longer for sale. Change your cart to
                continue.
              </Link>
            </p>
          )}
          {items.length > 0 && effectiveAddressId == null ? (
            <p className="mt-2 text-center text-sm text-muted-foreground">
              Add a delivery address to continue.
            </p>
          ) : null}
          {cartQuery.isSuccess && !items.length && (
            <p className="mt-2 text-center text-sm">
              <Link
                to={paths.products.getHref()}
                className="inline-flex min-h-11 items-center text-primary underline underline-offset-4 hover:no-underline"
              >
                Cart is empty — browse products
              </Link>
            </p>
          )}
        </div>
      </div>
    </ContentLayout>
  );
};

export default CheckoutRoute;
