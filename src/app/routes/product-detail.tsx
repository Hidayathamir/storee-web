import { useQueryClient } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router';

import { StoreLayout } from '@/components/layouts/store-layout';
import { Button } from '@/components/ui/button';
import { QuantityInput } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import {
  DealBadge,
  DealProducts,
} from '@/features/bundle-deals/components/product-deals';
import { getCart, useAddCartItem } from '@/features/cart/api/cart';
import {
  useRecommendedProducts,
  useRecordView,
} from '@/features/products/api/get-picks';
import { useProduct } from '@/features/products/api/get-products';
import { ProductReviews } from '@/features/products/components/product-reviews';
import { ProductRow } from '@/features/products/components/product-row';
import { RemoveProductButton } from '@/features/products/components/remove-product-button';
import { ReportProductButton } from '@/features/products/components/report-product-button';
import { SaleTag } from '@/features/products/components/sale-tag';
import { BanButton } from '@/features/users/components/ban-button';
import {
  useAddToWishlist,
  useRemoveFromWishlist,
  useWishlistStatus,
} from '@/features/wishlist/api/wishlist';
import { useUser } from '@/lib/auth';
import type { ProductVariant } from '@/types/api';
import { cn } from '@/utils/cn';
import { formatPrice, formatSold } from '@/utils/format';
import {
  RESUME_PARAM,
  savePendingCart,
  takePendingCart,
} from '@/utils/pending-cart';
import { plural } from '@/utils/plural';
import { percentOff } from '@/utils/sale-price';

const SimilarProducts = ({ productId }: { productId: number }) => (
  <ProductRow
    title="You may also like"
    query={useRecommendedProducts(productId)}
  />
);

// The reason the SKU is only the last choice is because it is a code for the seller, but without options it is the only difference that the buyer can see.
const variantName = (variant: ProductVariant, isOnly: boolean) =>
  variant.options?.map((o) => o.value).join(', ') ||
  (isOnly ? 'Standard' : variant.sku);

type PriceBlockProps = {
  variants: ProductVariant[];
  selected?: ProductVariant;
  size?: 'large' | 'small';
};

const PriceBlock = ({
  variants,
  selected,
  size = 'large',
}: PriceBlockProps) => {
  const shown = selected ? [selected] : variants;
  if (shown.length === 0) return null;
  const prices = shown.map((v) => v.flash_sale_price ?? v.price);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  // The reason a price range has no old price is because each variant has its own, and one of them would be wrong for the others.
  const before = shown.length === 1 && shown[0].price > low && shown[0].price;
  const isLarge = size === 'large';
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <p
        className={cn(
          'font-display font-bold text-buy',
          isLarge ? 'text-3xl' : 'text-lg leading-tight',
        )}
      >
        {formatPrice(low)}
        {high > low && ` – ${formatPrice(high)}`}
      </p>
      {before && (
        <p
          className={cn(
            'text-muted-foreground line-through',
            isLarge ? 'text-base' : 'text-xs',
          )}
        >
          {formatPrice(before)}
        </p>
      )}
      {before && isLarge && <SaleTag percent={percentOff(before, low)} />}
    </div>
  );
};

const ProductDetail = () => {
  const navigate = useNavigate();
  const { productId: pid } = useParams();
  const location = useLocation();
  const productId = Number(pid ?? location.pathname.split('/').pop());
  const productQuery = useProduct({ id: productId });
  const [variantId, setVariantId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [imageIndex, setImageIndex] = useState(0);
  const [isAsking, setIsAsking] = useState(false);
  const variantsRef = useRef<HTMLDivElement>(null);
  const user = useUser().data;
  const loggedIn = !!user;
  const addCart = useAddCartItem();
  const queryClient = useQueryClient();
  const notify = useNotifications((s) => s.addNotification);
  const statusQuery = useWishlistStatus({
    productId,
    queryConfig: { enabled: loggedIn },
  });
  const addWish = useAddToWishlist();
  const removeWish = useRemoveFromWishlist();
  const wishlisted = !!(statusQuery.data as { wishlisted?: boolean })
    ?.wishlisted;

  const product = productQuery.data;
  const isOwn = loggedIn && product?.seller_id === user.id;
  const { mutate: recordView } = useRecordView();
  const viewedId =
    loggedIn && !isOwn && product?.status === 'active' ? product.id : undefined;
  useEffect(() => {
    if (viewedId) recordView(viewedId);
  }, [viewedId, recordView]);
  const { mutate: addToCart } = addCart;
  const buy = useCallback(
    (variant: number, count: number, isNow: boolean) =>
      addToCart(
        { variant_id: variant, quantity: count },
        {
          onSuccess: async () => {
            const openCart = () => navigate(paths.app.cart.getHref());
            if (!isNow) {
              notify({
                type: 'success',
                title: 'Added to cart',
                action: { text: 'View cart', onClick: openCart },
              });
              return;
            }
            const cart = await queryClient
              .fetchQuery({ queryKey: ['cart'], queryFn: getCart })
              .catch(() => undefined);
            // The reason a cart with other products opens first is because the checkout buys everything in it.
            if (cart?.items.length === 1)
              navigate(paths.app.checkout.getHref());
            else openCart();
          },
        },
      ),
    [addToCart, navigate, notify, queryClient],
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const isBack = searchParams.has(RESUME_PARAM);
  const loadedId = product?.id;
  useEffect(() => {
    if (!isBack || !loggedIn || !loadedId) return;
    const choice = takePendingCart(loadedId);
    setSearchParams({}, { replace: true });
    if (!choice || isOwn) return;
    setVariantId(choice.variant_id);
    setQuantity(choice.quantity);
    buy(choice.variant_id, choice.quantity, choice.buy_now);
  }, [isBack, loggedIn, loadedId, isOwn, setSearchParams, buy]);
  const variants = product?.variants ?? [];
  const selectedVariant =
    variants.find((v) => v.id === variantId) ??
    (variants.length === 1 ? variants[0] : undefined);

  if (productQuery.isLoading || productQuery.isError) {
    return (
      <StoreLayout>
        <QueryState
          isLoading={productQuery.isLoading}
          isError={productQuery.isError}
          onRetry={() => productQuery.refetch()}
          loadingLabel="Loading product"
          errorMessage="Could not load this product."
          skeletonClassName="aspect-square w-full"
          skeletonCount={1}
        />
      </StoreLayout>
    );
  }
  if (!product)
    return (
      <StoreLayout>
        <p>Product not found.</p>
      </StoreLayout>
    );

  const isSoldOut = selectedVariant
    ? selectedVariant.stock === 0
    : variants.every((v) => v.stock === 0);

  const handleBuy = (isNow: boolean) => {
    if (!selectedVariant) {
      setIsAsking(true);
      variantsRef.current?.scrollIntoView?.({ block: 'center' });
      return;
    }
    if (!loggedIn) {
      savePendingCart({
        product_id: product.id,
        variant_id: selectedVariant.id,
        quantity,
        buy_now: isNow,
      });
      navigate(
        paths.auth.login.getHref(`${location.pathname}?${RESUME_PARAM}=1`),
      );
      return;
    }
    buy(selectedVariant.id, quantity, isNow);
  };

  return (
    <StoreLayout hasBottomBar={!isOwn}>
      <Link
        to={paths.products.getHref()}
        className="inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4 hover:no-underline"
      >
        ← All products
      </Link>
      <div className="mt-4 grid gap-6 md:grid-cols-2">
        <div>
          <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-muted">
            {(product.images?.[imageIndex] ?? product.images?.[0]) ? (
              <img
                key={product.images?.[imageIndex] ?? product.images?.[0]}
                src={product.images?.[imageIndex] ?? product.images?.[0]}
                alt={product.name}
                loading="lazy"
                decoding="async"
                className="size-full object-cover"
              />
            ) : (
              <span className="text-muted-foreground">No image</span>
            )}
          </div>
          {(product.images?.length ?? 0) > 1 && (
            <div
              className="mt-3 flex gap-2 overflow-x-auto pb-1"
              role="group"
              aria-label="Product photos"
            >
              {product.images!.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setImageIndex(i)}
                  aria-pressed={i === imageIndex}
                  aria-label={`View photo ${i + 1} of ${product.images!.length}`}
                  className={cn(
                    'size-11 shrink-0 overflow-hidden rounded-md ring-2 ring-offset-2 ring-offset-background',
                    i === imageIndex ? 'ring-primary' : 'ring-transparent',
                  )}
                >
                  <img
                    src={src}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="size-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="space-y-3">
          <h1 className="text-2xl font-bold">{product.name}</h1>
          {product.review_count > 0 ? (
            <p className="flex items-center gap-1 text-sm text-muted-foreground">
              <Star
                className="size-4 fill-amber-400 text-amber-400"
                aria-hidden="true"
              />
              {product.average_rating?.toFixed(1)} ·{' '}
              {plural(product.review_count, 'review')}
              {product.sold_count > 0 && ` · ${formatSold(product.sold_count)}`}
            </p>
          ) : (
            product.sold_count > 0 && (
              <p className="text-sm text-muted-foreground">
                {formatSold(product.sold_count)}
              </p>
            )
          )}
          <PriceBlock variants={variants} selected={selectedVariant} />
          {product.status === 'removed' && (
            <p className="rounded border border-destructive p-3 text-sm">
              An admin removed this product. Reason: {product.removed_reason}
            </p>
          )}
          <DealBadge productId={product.id} />
          <p className="whitespace-pre-line text-sm text-muted-foreground">
            {product.description}
          </p>
          {product.seller?.name && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              {product.seller.avatar_url ? (
                <img
                  src={product.seller.avatar_url}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="size-6 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground"
                >
                  {product.seller.name.charAt(0).toUpperCase()}
                </span>
              )}
              <span>
                Sold by{' '}
                <Link
                  to={paths.shop.getHref(product.seller.id)}
                  className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4 hover:no-underline"
                >
                  {product.seller.name}
                </Link>
              </span>
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            You see the shipping cost at checkout, before you place the order.
          </p>

          <div>
            <p className="text-sm font-medium">Variant</p>
            <div
              ref={variantsRef}
              role="group"
              aria-label="Variant"
              className="mt-1 flex scroll-mt-40 flex-wrap gap-2"
            >
              {variants.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  disabled={v.stock === 0}
                  aria-pressed={selectedVariant?.id === v.id}
                  onClick={() => {
                    setVariantId(v.id);
                    setIsAsking(false);
                    setQuantity(Math.min(quantity, Math.max(1, v.stock)));
                  }}
                  className={cn(
                    'inline-flex min-h-11 items-center rounded border px-3 py-1 text-sm',
                    selectedVariant?.id === v.id
                      ? 'border-primary bg-accent text-primary'
                      : 'bg-card',
                    v.stock === 0 && 'opacity-40 line-through',
                  )}
                >
                  {variantName(v, variants.length === 1)}
                  {v.stock === 0 && ' · sold out'}
                </button>
              ))}
              {variants.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No variants available.
                </p>
              )}
              {variants.length > 1 && !selectedVariant && (
                <p
                  role={isAsking ? 'alert' : undefined}
                  className={cn(
                    'w-full text-sm',
                    isAsking
                      ? 'font-medium text-destructive'
                      : 'text-muted-foreground',
                  )}
                >
                  Choose a variant to buy this product.
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-sm font-medium" htmlFor="qty">
              Qty
            </label>
            <QuantityInput
              id="qty"
              value={quantity}
              max={selectedVariant?.stock || undefined}
              onChange={setQuantity}
            />
            {selectedVariant && (
              <span className="text-sm text-muted-foreground">
                {selectedVariant.stock} in stock
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {isOwn ? (
              <p className="flex min-h-11 items-center gap-2 text-sm">
                This is your product, so you cannot buy it.
                <Link
                  to={paths.app.sellerProducts.getHref()}
                  className="text-primary underline underline-offset-4 hover:no-underline"
                >
                  Manage products
                </Link>
              </p>
            ) : (
              <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 border-t bg-card px-4 py-3 md:static md:border-0 md:bg-transparent md:p-0">
                <div className="min-w-0 md:hidden">
                  <PriceBlock
                    variants={variants}
                    selected={selectedVariant}
                    size="small"
                  />
                </div>
                {isSoldOut ? (
                  <Button variant="buy" disabled className="shrink-0 px-8">
                    Sold out
                  </Button>
                ) : (
                  <div className="flex shrink-0 gap-2">
                    <Button
                      variant="outline"
                      className="border-buy px-3 text-buy hover:text-buy md:px-6"
                      onClick={() => handleBuy(false)}
                      disabled={addCart.isPending}
                    >
                      Add to cart
                    </Button>
                    <Button
                      variant="buy"
                      className="px-4 md:px-8"
                      onClick={() => handleBuy(true)}
                      disabled={addCart.isPending}
                    >
                      Buy now
                    </Button>
                  </div>
                )}
              </div>
            )}
            {product.seller && !isOwn && (
              <Link
                to={paths.app.chat.getHref(product.seller.id, product.id)}
                className="inline-flex min-h-11 items-center rounded-md border px-4 text-sm font-medium hover:bg-accent"
              >
                Chat with seller
              </Link>
            )}
            {user?.is_admin && product.status === 'banned' && (
              <p className="flex min-h-11 items-center text-sm font-medium text-destructive">
                The seller is banned.
              </p>
            )}
            {user?.is_admin &&
              product.seller &&
              !isOwn &&
              product.status === 'active' && (
                <BanButton
                  userId={product.seller.id}
                  name={`${product.seller.name} (@${product.seller.username})`}
                  label="Ban seller"
                />
              )}
            {user?.is_admin &&
              ['active', 'removed'].includes(product.status) && (
                <RemoveProductButton
                  productId={product.id}
                  name={product.name}
                  status={product.status}
                />
              )}
            {loggedIn && (
              <Button
                variant="outline"
                onClick={() =>
                  wishlisted
                    ? removeWish.mutate(product.id)
                    : addWish.mutate(product.id)
                }
              >
                {wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
              </Button>
            )}
            {!loggedIn && (
              <Link to={paths.auth.login.getHref(location.pathname)}>
                <Button variant="outline">Add to wishlist</Button>
              </Link>
            )}
          </div>
          {loggedIn &&
            !isOwn &&
            !user?.is_admin &&
            product.status === 'active' && (
              <ReportProductButton productId={product.id} name={product.name} />
            )}
        </div>
      </div>

      <ProductReviews
        key={product.id}
        productId={product.id}
        sellerId={product.seller_id}
      />
      <div className="mt-8">
        <DealProducts productId={product.id} />
        <SimilarProducts productId={product.id} />
      </div>
    </StoreLayout>
  );
};

const ProductDetailRoute = () => {
  const { productId } = useParams();
  // The reason the page has a key is because the quantity and the variant of one product must not stay when the buyer opens the next one.
  return <ProductDetail key={productId} />;
};

export default ProductDetailRoute;
