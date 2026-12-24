import { z } from 'zod';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { Form, Input } from '@/components/ui/form';
import {
  useCreateFlashSale,
  useDeleteFlashSale,
  useFlashSales,
} from '@/features/flash-sales/api/flash-sales';
import { useProducts } from '@/features/products/api/get-products';

const flashSaleSchema = z.object({
  name: z.string().min(1, 'Required').max(255),
  starts_at: z.string().min(1, 'Required'),
  ends_at: z.string().min(1, 'Required'),
  variant_id: z.coerce.number(),
  flash_price: z.coerce.number().min(0),
  flash_stock: z.coerce.number().min(0),
});

const SellerFlashSalesRoute = () => {
  const salesQuery = useFlashSales();
  const productsQuery = useProducts({ params: { limit: 50 } });
  const createSale = useCreateFlashSale();
  const deleteSale = useDeleteFlashSale();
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
        <section className="h-fit rounded border bg-white p-4">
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
                    className="mt-1 block w-full rounded-md border p-2 text-sm"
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
            <div
              key={s.id}
              className="flex items-center justify-between rounded border bg-white p-3 text-sm"
            >
              <p>
                <strong>{s.name}</strong> ·{' '}
                {new Date(s.starts_at).toLocaleString()} →{' '}
                {new Date(s.ends_at).toLocaleString()} · {s.variants.length}{' '}
                variant(s)
              </p>
              <Button
                size="sm"
                variant="destructive"
                isLoading={deleteSale.isPending}
                onClick={() => deleteSale.mutate(s.id)}
              >
                Delete
              </Button>
            </div>
          ))}
          {sales.length === 0 && !salesQuery.isLoading && (
            <p className="text-sm text-gray-500">No flash sales yet.</p>
          )}
        </section>
      </div>
    </ContentLayout>
  );
};

export default SellerFlashSalesRoute;
