import { useQueries } from '@tanstack/react-query';
import { Zap } from 'lucide-react';
import { useEffect, useState } from 'react';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Form, Input, FormPanel } from '@/components/ui/form';
import { List, ListRow } from '@/components/ui/list-row';
import { useNotifications } from '@/components/ui/notifications';
import { QueryState } from '@/components/ui/query-state';
import { PeriodBadge } from '@/components/ui/status-badge';
import {
  useCreateFlashSale,
  useDeleteFlashSale,
  useFlashSales,
  useUpdateFlashSale,
} from '@/features/flash-sales/api/flash-sales';
import {
  EMPTY_ITEM,
  FlashSaleItems,
} from '@/features/flash-sales/components/flash-sale-items';
import {
  flashSalePeriodSchema,
  flashSaleSchema,
  VariantInfo,
} from '@/features/flash-sales/utils/schema';
import { useProducts } from '@/features/products/api/get-products';
import { getProductVariants } from '@/features/seller/api/products';
import { useUser } from '@/lib/auth';
import type { FlashSale } from '@/types/api';
import { confirmDelete } from '@/utils/confirm-delete';
import { formatPrice, formatDate } from '@/utils/format';
import { fromLocalInput, inDays, toLocalInput } from '@/utils/local-input';
import { plural } from '@/utils/plural';
import { variantName } from '@/utils/variant-name';

const FlashSaleVariantRow = ({
  variantId,
  flashPrice,
  flashStock,
  flashUsed,
  variantMap,
}: {
  variantId: number;
  flashPrice: number;
  flashStock: number;
  flashUsed: number;
  variantMap: Map<number, VariantInfo>;
}) => {
  const info = variantMap.get(variantId);
  return (
    <li className="flex flex-wrap items-center gap-2">
      {info?.image ? (
        <img
          src={info.image}
          alt=""
          loading="lazy"
          decoding="async"
          className="size-8 shrink-0 rounded object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded bg-muted text-[9px] text-muted-foreground"
        >
          None
        </span>
      )}
      <span className="min-w-0 flex-1 basis-40 break-words">
        {info?.name ?? `Variant #${variantId}`}
      </span>
      <span className="font-semibold text-buy">{formatPrice(flashPrice)}</span>
      <span className="text-muted-foreground">
        {flashUsed} of {flashStock} sold
      </span>
    </li>
  );
};

const FlashSaleRow = ({
  sale,
  variantMap,
}: {
  sale: FlashSale;
  variantMap: Map<number, VariantInfo>;
}) => {
  const [editing, setEditing] = useState(false);
  const updateSale = useUpdateFlashSale();
  const deleteSale = useDeleteFlashSale();
  if (editing) {
    return (
      <li className="bg-muted/40 p-4">
        <Form
          schema={flashSalePeriodSchema}
          options={{
            defaultValues: {
              name: sale.name,
              starts_at: toLocalInput(sale.starts_at),
              ends_at: toLocalInput(sale.ends_at),
            },
          }}
          onSubmit={(v) =>
            updateSale.mutate(
              {
                id: sale.id,
                body: {
                  name: v.name,
                  starts_at: fromLocalInput(v.starts_at, sale.starts_at),
                  ends_at: fromLocalInput(v.ends_at, sale.ends_at),
                },
              },
              { onSuccess: () => setEditing(false) },
            )
          }
        >
          {({ register, formState }) => (
            <>
              <Input
                label="Sale name"
                registration={register('name')}
                error={formState.errors['name']}
              />
              <Input
                label="Starts at"
                type="datetime-local"
                registration={register('starts_at')}
                error={formState.errors['starts_at']}
              />
              <Input
                label="Ends at"
                type="datetime-local"
                registration={register('ends_at')}
                error={formState.errors['ends_at']}
              />
              <Button type="submit" size="sm" isLoading={updateSale.isPending}>
                Save sale
              </Button>{' '}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setEditing(false)}
              >
                Cancel
              </Button>
            </>
          )}
        </Form>
      </li>
    );
  }
  return (
    <ListRow
      title={sale.name}
      badge={<PeriodBadge startsAt={sale.starts_at} endsAt={sale.ends_at} />}
      actions={
        <>
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            Edit
          </Button>
          <Button
            size="sm"
            variant="danger"
            isLoading={deleteSale.isPending}
            onClick={confirmDelete(() => deleteSale.mutate(sale.id))}
          >
            Delete
          </Button>
        </>
      }
      details={
        sale.variants.length > 0 && (
          <ul className="mt-3 space-y-2 border-t pt-3">
            {sale.variants.map((v) => (
              <FlashSaleVariantRow
                key={v.id}
                variantId={v.variant_id}
                flashPrice={v.flash_price}
                flashStock={v.flash_stock}
                flashUsed={v.flash_used}
                variantMap={variantMap}
              />
            ))}
          </ul>
        )
      }
    >
      <p>{plural(sale.variants.length, 'product')}</p>
      <p className="text-muted-foreground">
        {formatDate(sale.starts_at)} to {formatDate(sale.ends_at)}
      </p>
    </ListRow>
  );
};

const SellerFlashSalesRoute = () => {
  const userQuery = useUser();
  // The reason an admin has no seller filter is because platform flash sales can hold products of every shop.
  const shopId = userQuery.data?.is_admin ? undefined : userQuery.data?.id;
  const salesQuery = useFlashSales({
    sellerId: shopId,
    queryConfig: { enabled: !!userQuery.data?.id },
  });
  // The reason products are scoped to this seller is because flash-sale variants can only come from the seller's own catalog, and the variants endpoint requires auth.
  const productsQuery = useProducts({
    params: { limit: 50, seller_id: shopId },
    queryConfig: { enabled: !!userQuery.data?.id },
  });
  const createSale = useCreateFlashSale();
  const notify = useNotifications((s) => s.addNotification);
  const [created, setCreated] = useState(0);
  const sales = salesQuery.data?.items ?? [];
  const allProducts = productsQuery.data?.pages.flatMap((p) => p.items) ?? [];
  // The reason remaining pages load automatically is because the variant dropdown and row labels must cover every product, not just the first page.
  const { fetchNextPage, isFetchingNextPage, isFetchNextPageError } =
    productsQuery;
  // The reason a failed page stops the loading is because the effect would ask again at once, without an end.
  const hasNextPage = productsQuery.hasNextPage && !isFetchNextPageError;
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);
  // The reason variants are fetched per product is because the product list endpoint returns empty variant arrays; only the variants endpoint has them.
  const variantQueries = useQueries({
    queries: allProducts.map((p) => ({
      queryKey: ['product-variants', p.id],
      queryFn: () => getProductVariants(p.id, { limit: 50 }),
      enabled: !!userQuery.data?.id,
    })),
  });
  const variantMap = new Map<number, VariantInfo>();
  allProducts.forEach((p, i) => {
    const items = variantQueries[i]?.data?.items ?? [];
    items.forEach((v) => {
      const isOnly = items.length === 1 && !v.options?.length;
      variantMap.set(v.id, {
        name: isOnly ? p.name : `${p.name} (${variantName(v, items)})`,
        price: v.price,
        stock: v.stock,
        image: p.images?.[0],
      });
    });
  });
  const isLoadingVariants =
    !productsQuery.isError &&
    (productsQuery.isLoading ||
      hasNextPage ||
      variantQueries.some((query) => query.isLoading));

  return (
    <ContentLayout title="Seller flash sales">
      <Head title="Seller flash sales" />
      <div className="grid gap-6 lg:grid-cols-3">
        <FormPanel
          key={created}
          title="Create flash sale"
          openLabel="New flash sale"
        >
          <Form
            schema={flashSaleSchema(variantMap)}
            options={{
              defaultValues: {
                starts_at: toLocalInput(new Date()),
                ends_at: toLocalInput(inDays(1)),
                variants: [EMPTY_ITEM],
              },
            }}
            onSubmit={(v) =>
              createSale.mutate(
                {
                  ...v,
                  starts_at: fromLocalInput(v.starts_at),
                  ends_at: fromLocalInput(v.ends_at),
                },
                {
                  onSuccess: () => {
                    notify({
                      type: 'success',
                      title: 'Flash sale created',
                      message:
                        'Buyers see the lower price while the sale runs.',
                    });
                    setCreated((n) => n + 1);
                  },
                },
              )
            }
          >
            {(form) => (
              <>
                <Input
                  label="Name"
                  hint="Only you see this name."
                  registration={form.register('name')}
                  error={form.formState.errors['name']}
                />
                <Input
                  label="Starts at"
                  type="datetime-local"
                  registration={form.register('starts_at')}
                  error={form.formState.errors['starts_at']}
                />
                <Input
                  label="Ends at"
                  type="datetime-local"
                  registration={form.register('ends_at')}
                  error={form.formState.errors['ends_at']}
                />
                <FlashSaleItems
                  form={form}
                  variantMap={variantMap}
                  isLoading={isLoadingVariants}
                />
                <Button
                  type="submit"
                  size="sm"
                  className="block"
                  isLoading={createSale.isPending}
                >
                  Create
                </Button>
              </>
            )}
          </Form>
        </FormPanel>

        <section className="min-w-0 space-y-2 lg:col-span-2">
          <List>
            {sales.map((s) => (
              <FlashSaleRow key={s.id} sale={s} variantMap={variantMap} />
            ))}
          </List>
          <QueryState
            isLoading={salesQuery.isLoading}
            isError={salesQuery.isLoadingError}
            onRetry={() => salesQuery.refetch()}
            loadingLabel="Loading flash sales"
            errorMessage="Could not load this list."
            skeletonClassName="h-16 w-full"
            skeletonCount={2}
          />
          {sales.length === 0 &&
            !salesQuery.isLoading &&
            !salesQuery.isLoadingError && (
              <EmptyState
                icon={Zap}
                title="No flash sales yet"
                hint="Create a flash sale to show a lower price for a short time."
              />
            )}
        </section>
      </div>
    </ContentLayout>
  );
};

export default SellerFlashSalesRoute;
