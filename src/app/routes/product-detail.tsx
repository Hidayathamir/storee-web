import { Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useLocation } from 'react-router';

import { Button } from '@/components/ui/button';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import {
  DealBadge,
  DealProducts,
} from '@/features/bundle-deals/components/product-deals';
import { useAddCartItem } from '@/features/cart/api/cart';
import {
  useRecommendedProducts,
  useRecordView,
} from '@/features/products/api/get-picks';
import { useProduct } from '@/features/products/api/get-products';
import { ProductReviews } from '@/features/products/components/product-reviews';
import { ProductRow } from '@/features/products/components/product-row';
import { RemoveProductButton } from '@/features/products/components/remove-product-button';
import { ReportProductButton } from '@/features/products/components/report-product-button';
import { BanButton } from '@/features/users/components/ban-button';
import {
  useAddToWishlist,
  useRemoveFromWishlist,
  useWishlistStatus,
} from '@/features/wishlist/api/wishlist';
import { useUser } from '@/lib/auth';
import { cn } from '@/utils/cn';
import { formatPrice, formatSold } from '@/utils/format';

const SimilarProducts = ({ productId }: { productId: number }) => (
  <ProductRow
    title="You may also like"
    query={useRecommendedProducts(productId)}
  />
);

const ProductDetail = () => {
  const navigate = useNavigate();
  const { productId: pid } = useParams();
  const location = useLocation();
  const productId = Number(pid ?? location.pathname.split('/').pop());
  const productQuery = useProduct({ id: productId });
  const [variantId, setVariantId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [imageIndex, setImageIndex] = useState(0);
  const user = useUser().data;
  const loggedIn = !!user;
  const addCart = useAddCartItem();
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
  const variants = product?.variants ?? [];
  const selectedVariant =
    variants.find((v) => v.id === variantId) ??
    (variants.length === 1 ? variants[0] : undefined);

  if (productQuery.isLoading || productQuery.isError) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-6">
        <QueryState
          isLoading={productQuery.isLoading}
          isError={productQuery.isError}
          onRetry={() => productQuery.refetch()}
          loadingLabel="Loading product"
          errorMessage="Could not load this product."
          skeletonClassName="aspect-square w-full"
          skeletonCount={1}
        />
      </main>
    );
  }
  if (!product)
    return (
      <main className="mx-auto max-w-5xl px-4 py-6">
        <p>Product not found.</p>
      </main>
    );

  const handleAddToCart = () => {
    if (!loggedIn) {
      navigate(paths.auth.login.getHref(location.pathname));
      return;
    }
    if (!selectedVariant) return;
    addCart.mutate(
      { variant_id: selectedVariant.id, quantity },
      { onSuccess: () => navigate(paths.app.cart.getHref()) },
    );
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <Link
        to={paths.products.getHref()}
        className="inline-flex min-h-11 items-center text-sm text-primary hover:underline"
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
              {product.average_rating?.toFixed(1)} · {product.review_count}{' '}
              reviews
              {product.sold_count > 0 && ` · ${formatSold(product.sold_count)}`}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              No reviews yet
              {product.sold_count > 0 && ` · ${formatSold(product.sold_count)}`}
            </p>
          )}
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
                  className="inline-flex min-h-11 items-center font-medium text-primary hover:underline"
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
            <div className="mt-1 flex flex-wrap gap-2">
              {variants.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  disabled={v.stock === 0}
                  onClick={() => setVariantId(v.id)}
                  className={cn(
                    'inline-flex min-h-11 items-center rounded border px-3 py-1 text-sm',
                    selectedVariant?.id === v.id
                      ? 'border-primary bg-accent text-primary'
                      : 'bg-card',
                    v.stock === 0 && 'opacity-40 line-through',
                  )}
                >
                  {v.sku}
                  {v.options?.length
                    ? ` (${v.options.map((o) => `${o.name}: ${o.value}`).join(', ')})`
                    : ''}{' '}
                  · {formatPrice(v.flash_sale_price ?? v.price)} · stock{' '}
                  {v.stock}
                </button>
              ))}
              {variants.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No variants available.
                </p>
              )}
              {variants.length > 1 && !selectedVariant && (
                <p className="w-full text-sm text-muted-foreground">
                  Select a variant to see the price.
                </p>
              )}
            </div>
          </div>

          {selectedVariant && (
            <p className="text-xl font-semibold">
              {formatPrice(
                (selectedVariant.flash_sale_price ?? selectedVariant.price) *
                  quantity,
              )}
              {selectedVariant.flash_sale_price != null &&
                selectedVariant.flash_sale_price < selectedVariant.price && (
                  <span className="ml-2 text-base font-normal text-muted-foreground line-through">
                    {formatPrice(selectedVariant.price * quantity)}
                  </span>
                )}
            </p>
          )}

          <div className="flex items-center gap-2">
            <label className="text-sm font-medium" htmlFor="qty">
              Qty
            </label>
            <input
              id="qty"
              type="number"
              min={1}
              max={selectedVariant?.stock || undefined}
              value={quantity}
              onChange={(e) => {
                const next = Math.max(1, Number(e.target.value) || 1);
                setQuantity(
                  selectedVariant
                    ? Math.min(next, Math.max(1, selectedVariant.stock))
                    : next,
                );
              }}
              className="min-h-11 w-20 rounded border px-2 py-1 text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {isOwn ? (
              <p className="flex min-h-11 items-center gap-2 text-sm">
                This is your product, so you cannot buy it.
                <Link
                  to={paths.app.sellerProducts.getHref()}
                  className="text-primary hover:underline"
                >
                  Manage products
                </Link>
              </p>
            ) : (
              <Button
                onClick={handleAddToCart}
                isLoading={addCart.isPending}
                disabled={!selectedVariant || selectedVariant.stock === 0}
              >
                Add to cart
              </Button>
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
            {loggedIn &&
              !isOwn &&
              !user?.is_admin &&
              product.status === 'active' && (
                <ReportProductButton
                  productId={product.id}
                  name={product.name}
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
                <Button variant="outline">Log in to wishlist</Button>
              </Link>
            )}
          </div>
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
    </main>
  );
};

const ProductDetailRoute = () => {
  const { productId } = useParams();
  // The reason the page has a key is because the quantity and the variant of one product must not stay when the buyer opens the next one.
  return <ProductDetail key={productId} />;
};

export default ProductDetailRoute;
