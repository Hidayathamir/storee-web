import { Package } from 'lucide-react';
import { useState } from 'react';
import type { FieldError } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Form, Input, Select, Textarea, FormPanel } from '@/components/ui/form';
import { List } from '@/components/ui/list-row';
import { useNotifications } from '@/components/ui/notifications';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import {
  flattenCategories,
  useCategories,
} from '@/features/categories/api/get-categories';
import { useProducts } from '@/features/products/api/get-products';
import { useCreateListing } from '@/features/seller/api/create-listing';
import { ProductItem } from '@/features/seller/components/product-item';
import { newProductSchema } from '@/features/seller/utils/product-schema';
import { useUser } from '@/lib/auth';

const SellerProductsRoute = () => {
  const userQuery = useUser();
  const categoriesQuery = useCategories();
  const productsQuery = useProducts({
    params: { limit: 50, seller_id: userQuery.data?.id },
    queryConfig: { enabled: !!userQuery.data?.id },
  });
  const createListing = useCreateListing();
  const notify = useNotifications((s) => s.addNotification);
  const [created, setCreated] = useState(0);
  const categories = flattenCategories(categoriesQuery.data ?? []);
  const products = productsQuery.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <ContentLayout title="Seller products">
      <Head title="Seller products" />
      {userQuery.data && !userQuery.data.is_seller && (
        <p className="mb-4 rounded-lg border bg-card p-4 text-sm">
          Welcome, seller. Create your first product to open your shop. After
          that, you find your orders, balance and vouchers in the menu.
        </p>
      )}
      {userQuery.data?.is_seller && (
        <Link
          to={paths.shop.getHref(userQuery.data.id)}
          className="mb-4 inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4 hover:no-underline"
        >
          View my shop
        </Link>
      )}
      <div className="grid gap-6 lg:grid-cols-3">
        <FormPanel key={created} title="Create product" openLabel="New product">
          <Form
            schema={newProductSchema}
            options={{
              defaultValues: {
                name: '',
                description: '',
                weight_grams: 1000,
              } as z.infer<typeof newProductSchema>,
            }}
            onSubmit={(v) =>
              createListing.mutate(
                {
                  name: v.name,
                  category_id: Number(v.category_id),
                  description: v.description,
                  status: v.status,
                  weight_grams: v.weight_grams,
                  price: v.price,
                  stock: v.stock,
                  photos: [...(v.photos ?? [])],
                },
                {
                  onSuccess: ({ isComplete }) => {
                    setCreated((n) => n + 1);
                    if (!isComplete)
                      notify({
                        type: 'warning',
                        title: 'Saved as a draft',
                        message:
                          'The price or a photo is missing. Open “Photos and stock” to add it, then set the product to active.',
                      });
                    else
                      notify({
                        type: 'success',
                        title:
                          v.status === 'active'
                            ? 'Your product is for sale'
                            : 'Draft saved',
                      });
                  },
                },
              )
            }
          >
            {({ register, formState }) => {
              return (
                <>
                  <Input
                    label="Name"
                    registration={register('name')}
                    error={formState.errors['name']}
                  />
                  <Select
                    label="Category"
                    registration={register('category_id')}
                    error={formState.errors['category_id']}
                    options={[
                      { label: 'Choose a category', value: '' },
                      ...categories.map((c) => ({
                        label: c.name,
                        value: c.id,
                      })),
                    ]}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      type="number"
                      label="Price (Rp)"
                      registration={register('price')}
                      error={formState.errors['price']}
                    />
                    <Input
                      type="number"
                      label="Stock"
                      registration={register('stock')}
                      error={formState.errors['stock']}
                    />
                  </div>
                  <Input
                    type="file"
                    accept="image/*"
                    multiple
                    label="Photos (at most 5)"
                    registration={register('photos')}
                    error={formState.errors['photos'] as FieldError}
                  />
                  <Input
                    label="Weight in grams (with packaging)"
                    type="number"
                    registration={register('weight_grams')}
                    error={formState.errors['weight_grams']}
                  />
                  <Textarea
                    label="Description"
                    registration={register('description')}
                    error={formState.errors['description']}
                  />
                  <Select
                    label="Status"
                    registration={register('status')}
                    error={formState.errors['status']}
                    options={[
                      { label: 'Active: buyers can see it', value: 'active' },
                      { label: 'Draft: only you can see it', value: 'draft' },
                    ]}
                  />
                  <Button
                    type="submit"
                    size="sm"
                    isLoading={createListing.isPending}
                  >
                    Create
                  </Button>
                </>
              );
            }}
          </Form>
        </FormPanel>

        <section className="min-w-0 lg:col-span-2">
          <h2 className="mb-3 font-semibold">Your catalog</h2>
          <QueryState
            isLoading={productsQuery.isLoading}
            isError={productsQuery.isLoadingError}
            onRetry={() => productsQuery.refetch()}
            loadingLabel="Loading products"
            errorMessage="Could not load this list."
            skeletonClassName="h-16 w-full"
            skeletonCount={2}
          />
          <List>
            {products.map((p) => (
              <ProductItem key={p.id} product={p} />
            ))}
          </List>
          {products.length === 0 && !productsQuery.isLoading && (
            <EmptyState
              icon={Package}
              title="No products yet"
              hint="Create your first product with a photo, a price and the stock."
            />
          )}
          {productsQuery.hasNextPage && (
            <div className="mt-3">
              <Button
                type="button"
                variant="outline"
                isLoading={productsQuery.isFetchingNextPage}
                onClick={() => productsQuery.fetchNextPage()}
              >
                Load more
              </Button>
            </div>
          )}
        </section>
      </div>
    </ContentLayout>
  );
};

export default SellerProductsRoute;
