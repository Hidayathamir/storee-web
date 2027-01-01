import { Gift } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { z } from 'zod';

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
  dealText,
  useBundleDeals,
  useCreateBundleDeal,
  useDeleteBundleDeal,
  useUpdateBundleDeal,
} from '@/features/bundle-deals/api/bundle-deals';
import { useProducts } from '@/features/products/api/get-products';
import { useUser } from '@/lib/auth';
import type { BundleDeal, Product } from '@/types/api';
import { confirmDelete } from '@/utils/confirm-delete';
import { formatDate } from '@/utils/format';
import { fromLocalInput, inDays, toLocalInput } from '@/utils/local-input';

const schema = z
  .object({
    name: z.string().trim().min(1, 'Required').max(100),
    min_quantity: z.coerce.number<string>().int().min(2).max(100),
    percent: z.coerce.number<string>().int().min(1).max(99),
    starts_at: z.string().min(1, 'Required'),
    ends_at: z.string().min(1, 'Required'),
    product_ids: z.array(z.string()).min(1, 'Choose a product').max(50),
  })
  .refine((v) => v.ends_at > v.starts_at, {
    path: ['ends_at'],
    message: 'The deal must end after it starts',
  })
  .refine((v) => new Date(v.ends_at) > new Date(), {
    path: ['ends_at'],
    message: 'The deal must end in the future',
  });

type DealValues = z.output<typeof schema>;

const toBody = (v: DealValues, saved?: BundleDeal) => ({
  ...v,
  starts_at: fromLocalInput(v.starts_at, saved?.starts_at),
  ends_at: fromLocalInput(v.ends_at, saved?.ends_at),
  product_ids: v.product_ids.map(Number),
});

const hasStarted = (deal: BundleDeal) => new Date(deal.starts_at) <= new Date();

type DealFieldsProps = {
  form: UseFormReturn<z.input<typeof schema>, unknown, DealValues>;
  products: Product[];
  isLoading: boolean;
  running?: BundleDeal;
};

const DealFields = ({
  form: {
    register,
    watch,
    formState: { errors },
  },
  products,
  isLoading,
  running,
}: DealFieldsProps) => {
  const deal = {
    min_quantity: Number(watch('min_quantity')),
    percent: Number(watch('percent')),
  };
  return (
    <>
      <Input
        label="Name"
        hint="Only you see this name."
        registration={register('name')}
        error={errors.name}
      />
      {running ? (
        <p className="text-sm text-muted-foreground">
          {dealText(running)}. This deal runs now, so its discount and its start
          stay the same.
        </p>
      ) : (
        <>
          <Input
            label="Minimum quantity"
            type="number"
            registration={register('min_quantity')}
            error={errors.min_quantity}
          />
          <Input
            label="Discount in percent"
            type="number"
            registration={register('percent')}
            error={errors.percent}
          />
          <Input
            label="Starts at"
            type="datetime-local"
            registration={register('starts_at')}
            error={errors.starts_at}
          />
        </>
      )}
      <Input
        label="Ends at"
        type="datetime-local"
        hint={running && 'A running deal can only end earlier.'}
        registration={register('ends_at')}
        error={errors.ends_at}
      />
      <fieldset>
        <legend className="text-sm font-medium">Products</legend>
        <div className="mt-1 max-h-60 overflow-y-auto rounded-md border px-3">
          {products.map((product) => (
            <label
              key={product.id}
              className="flex min-h-11 items-center gap-2 text-sm"
            >
              <input
                type="checkbox"
                value={product.id}
                className="size-4 shrink-0"
                {...register('product_ids')}
              />
              <span className="min-w-0 break-words">{product.name}</span>
            </label>
          ))}
          {products.length === 0 && (
            <p className="py-3 text-sm text-muted-foreground">
              {isLoading ? 'Loading products…' : 'Add a product first.'}
            </p>
          )}
        </div>
        {errors.product_ids && (
          <p role="alert" className="mt-1 text-sm text-destructive">
            {errors.product_ids.message}
          </p>
        )}
      </fieldset>
      {!running && deal.min_quantity > 1 && deal.percent > 0 && (
        <p className="rounded-md border border-dashed p-3 text-sm">
          Buyers see: <strong>{dealText(deal)}</strong>
        </p>
      )}
    </>
  );
};

type DealRowProps = {
  deal: BundleDeal;
  products: Product[];
  isLoading: boolean;
};

const DealRow = ({ deal, products, isLoading }: DealRowProps) => {
  const [editing, setEditing] = useState(false);
  const update = useUpdateBundleDeal();
  const remove = useDeleteBundleDeal();
  const notify = useNotifications((s) => s.addNotification);
  const running = hasStarted(deal) ? deal : undefined;
  if (editing) {
    const inDeal = new Set(deal.products.map((product) => product.id));
    return (
      <li className="bg-muted/40 p-4">
        <Form
          schema={schema.refine(
            (v) => !running || v.ends_at <= toLocalInput(running.ends_at),
            {
              path: ['ends_at'],
              message: `A running deal can only end earlier than ${formatDate(deal.ends_at)}`,
            },
          )}
          options={{
            defaultValues: {
              name: deal.name,
              min_quantity: String(deal.min_quantity),
              percent: String(deal.percent),
              starts_at: toLocalInput(deal.starts_at),
              ends_at: toLocalInput(deal.ends_at),
              product_ids: [...inDeal].map(String),
            },
          }}
          onSubmit={(v) =>
            update.mutate(
              { id: deal.id, body: toBody(v, deal) },
              {
                onSuccess: () => {
                  notify({ type: 'success', title: 'Bundle deal saved' });
                  setEditing(false);
                },
              },
            )
          }
        >
          {(form) => (
            <>
              <DealFields
                form={form}
                // The reason the products of the deal come first is because the seller must see them before all pages of the shop are loaded.
                products={[
                  ...deal.products,
                  ...products.filter((product) => !inDeal.has(product.id)),
                ]}
                isLoading={isLoading}
                running={running}
              />
              <Button type="submit" size="sm" isLoading={update.isPending}>
                Save deal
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
      title={deal.name}
      badge={<PeriodBadge startsAt={deal.starts_at} endsAt={deal.ends_at} />}
      actions={
        <>
          {new Date(deal.ends_at) > new Date() && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setEditing(true)}
            >
              Edit
            </Button>
          )}
          <Button
            size="sm"
            variant="danger"
            isLoading={remove.isPending}
            onClick={confirmDelete(() => remove.mutate(deal.id))}
          >
            Delete
          </Button>
        </>
      }
    >
      <p>{dealText(deal)}</p>
      <p className="text-muted-foreground">
        {formatDate(deal.starts_at)} to {formatDate(deal.ends_at)}
      </p>
      <p className="break-words text-muted-foreground">
        {deal.products.map((product) => product.name).join(', ')}
      </p>
    </ListRow>
  );
};

const SellerBundleDealsRoute = () => {
  const shopId = useUser().data?.id;
  const dealsQuery = useBundleDeals();
  const productsQuery = useProducts({
    params: { limit: 50, seller_id: shopId },
    queryConfig: { enabled: !!shopId },
  });
  const create = useCreateBundleDeal();
  // The reason the form has a key is because a new key empties it after a deal is created.
  const [formKey, setFormKey] = useState(0);
  const notify = useNotifications((s) => s.addNotification);
  const deals = dealsQuery.data?.items ?? [];
  const products = productsQuery.data?.pages.flatMap((p) => p.items) ?? [];
  // The reason the other pages load by themselves is because the seller must be able to choose every product.
  const { fetchNextPage, isFetchingNextPage, isFetchNextPageError } =
    productsQuery;
  // The reason a failed page stops the loading is because the effect would ask again at once, without an end.
  const hasNextPage = productsQuery.hasNextPage && !isFetchNextPageError;
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  return (
    <ContentLayout title="Seller bundle deals">
      <Head title="Seller bundle deals" />
      <div className="grid gap-6 lg:grid-cols-3">
        <FormPanel
          key={formKey}
          title="New bundle deal"
          openLabel="Add a bundle deal"
        >
          <Form
            schema={schema}
            options={{
              defaultValues: {
                starts_at: toLocalInput(new Date()),
                ends_at: toLocalInput(inDays(7)),
                product_ids: [],
              },
            }}
            onSubmit={(v) =>
              create.mutate(toBody(v), {
                onSuccess: () => {
                  notify({
                    type: 'success',
                    title: 'Bundle deal created',
                    message: 'Buyers see it on the page of each product.',
                  });
                  setFormKey((key) => key + 1);
                },
              })
            }
          >
            {(form) => (
              <>
                <DealFields
                  form={form}
                  products={products}
                  isLoading={productsQuery.isLoading}
                />
                <Button type="submit" size="sm" isLoading={create.isPending}>
                  Create
                </Button>
              </>
            )}
          </Form>
        </FormPanel>
        <section className="min-w-0 lg:col-span-2">
          <List label="Bundle deals">
            {deals.map((deal) => (
              <DealRow
                key={deal.id}
                deal={deal}
                products={products}
                isLoading={productsQuery.isLoading}
              />
            ))}
          </List>
          <QueryState
            isLoading={dealsQuery.isLoading}
            isError={dealsQuery.isLoadingError}
            onRetry={() => dealsQuery.refetch()}
            loadingLabel="Loading bundle deals"
            errorMessage="Could not load the bundle deals."
          />
          {dealsQuery.data && deals.length === 0 && (
            <EmptyState
              icon={Gift}
              title="No bundle deals yet"
              hint="Give a discount to buyers who take more than one product."
            />
          )}
        </section>
      </div>
    </ContentLayout>
  );
};

export default SellerBundleDealsRoute;
