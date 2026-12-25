import { useState } from 'react';
import { z } from 'zod';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { Form, Input } from '@/components/ui/form';
import { QueryState } from '@/components/ui/query-state';
import {
  useCreateFlashSale,
  useDeleteFlashSale,
  useFlashSales,
  useUpdateFlashSale,
} from '@/features/flash-sales/api/flash-sales';
import { useProducts } from '@/features/products/api/get-products';
import type { FlashSale } from '@/types/api';
import { confirmDelete } from '@/utils/confirm-delete';

const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const FlashSaleRow = ({ sale }: { sale: FlashSale }) => {
  const [editing, setEditing] = useState(false);
  const updateSale = useUpdateFlashSale();
  const deleteSale = useDeleteFlashSale();
  if (editing) {
    return (
      <div className="rounded border bg-muted/40 p-3">
        <Form
          schema={flashSaleSchema.pick({
            name: true,
            starts_at: true,
            ends_at: true,
          })}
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
                  starts_at: new Date(v.starts_at).toISOString(),
                  ends_at: new Date(v.ends_at).toISOString(),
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
      </div>
    );
  }
  return (
    <div className="flex items-center justify-between rounded border bg-card p-3 text-sm">
      <p>
        <strong>{sale.name}</strong> ·{' '}
        {new Date(sale.starts_at).toLocaleString()} →{' '}
        {new Date(sale.ends_at).toLocaleString()} · {sale.variants.length}{' '}
        variant(s)
      </p>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
          Edit
        </Button>
        <Button
          size="sm"
          variant="destructive"
          isLoading={deleteSale.isPending}
          onClick={confirmDelete(() => deleteSale.mutate(sale.id))}
        >
          Delete
        </Button>
      </div>
    </div>
  );
};

const flashSaleSchema = z.object({
  name: z.string().min(1, 'Required').max(255),
  starts_at: z.string().min(1, 'Required'),
  ends_at: z.string().min(1, 'Required'),
  variant_id: z.coerce.number().int(),
  flash_price: z.coerce.number().min(0).int(),
  flash_stock: z.coerce.number().min(0).int(),
});

const SellerFlashSalesRoute = () => {
  const salesQuery = useFlashSales();
  const productsQuery = useProducts({ params: { limit: 50 } });
  const createSale = useCreateFlashSale();
  const sales = salesQuery.data?.items ?? [];
  const variants = (
    productsQuery.data?.pages.flatMap((p) => p.items) ?? []
  ).flatMap((p) =>
    (p.variants ?? []).map((v) => ({
      id: v.id,
      label: `${p.name} · ${v.sku}`,
    })),
  );

  return (
    <ContentLayout title="Seller — Flash sales">
      <Head title="Seller flash sales" />
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="h-fit rounded border bg-card p-4">
          <h2 className="font-semibold">Create flash sale</h2>
          <Form
            schema={flashSaleSchema}
            onSubmit={(v) =>
              createSale.mutate({
                name: v.name,
                starts_at: new Date(v.starts_at).toISOString(),
                ends_at: new Date(v.ends_at).toISOString(),
                variants: [
                  {
                    variant_id: Number(v.variant_id),
                    flash_price: Number(v.flash_price),
                    flash_stock: Number(v.flash_stock),
                  },
                ],
              })
            }
          >
            {({ register, formState }) => (
              <>
                <Input
                  label="Name"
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
                <label className="block text-sm font-medium">
                  Variant
                  <select
                    className="mt-1 block min-h-11 w-full rounded-md border p-2 text-sm"
                    {...register('variant_id')}
                  >
                    {variants.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </label>
                <Input
                  label="Flash price"
                  type="number"
                  registration={register('flash_price')}
                  error={formState.errors['flash_price']}
                />
                <Input
                  label="Flash stock"
                  type="number"
                  registration={register('flash_stock')}
                  error={formState.errors['flash_stock']}
                />
                <Button
                  type="submit"
                  size="sm"
                  isLoading={createSale.isPending}
                >
                  Create
                </Button>
              </>
            )}
          </Form>
        </section>

        <section className="space-y-2 lg:col-span-2">
          {sales.map((s) => (
            <FlashSaleRow key={s.id} sale={s} />
          ))}
          <QueryState
            isLoading={salesQuery.isLoading}
            isError={salesQuery.isError}
            onRetry={() => salesQuery.refetch()}
            loadingLabel="Loading flash sales"
            errorMessage="Could not load this list."
            skeletonClassName="h-16 w-full"
            skeletonCount={2}
          />
          {sales.length === 0 &&
            !salesQuery.isLoading &&
            !salesQuery.isError && (
              <p className="text-sm text-muted-foreground">
                No flash sales yet.
              </p>
            )}
        </section>
      </div>
    </ContentLayout>
  );
};

export default SellerFlashSalesRoute;
