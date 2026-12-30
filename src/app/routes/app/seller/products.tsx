import { Package } from 'lucide-react';
import { Link } from 'react-router';
import { z } from 'zod';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Form, Input, Select, Textarea, FormPanel } from '@/components/ui/form';
import { List } from '@/components/ui/list-row';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import {
  flattenCategories,
  useCategories,
} from '@/features/categories/api/get-categories';
import { useProducts } from '@/features/products/api/get-products';
import { useCreateProduct } from '@/features/seller/api/products';
import { ProductItem } from '@/features/seller/components/product-item';
import { productSchema } from '@/features/seller/utils/product-schema';
import { useUser } from '@/lib/auth';
import { randomId } from '@/utils/random-id';
import { slugify } from '@/utils/slugify';

// The reason the address gets a random end is because two shops can sell a product with the same name, but an address must be unique.
const newSlug = (name: string) =>
  `${slugify(name).slice(0, 200) || 'product'}-${randomId().slice(0, 8)}`;

const SellerProductsRoute = () => {
  const userQuery = useUser();
  const categoriesQuery = useCategories();
  const productsQuery = useProducts({
    params: { limit: 50, seller_id: userQuery.data?.id },
    queryConfig: { enabled: !!userQuery.data?.id },
  });
  const createProduct = useCreateProduct();
  const categories = flattenCategories(categoriesQuery.data ?? []);
  const products = productsQuery.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <ContentLayout title="Seller products">
      <Head title="Seller products" />
      {userQuery.data && (
        <Link
          to={paths.shop.getHref(userQuery.data.id)}
          className="mb-4 inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4 hover:no-underline"
        >
          View my shop
        </Link>
      )}
      <div className="grid gap-6 lg:grid-cols-3">
        <FormPanel title="Create product" openLabel="New product">
          <Form
            schema={productSchema}
            options={{
              defaultValues: {
                name: '',
                description: '',
                weight_grams: 1000,
              } as z.infer<typeof productSchema>,
            }}
            onSubmit={(v) =>
              createProduct.mutate({
                name: v.name,
                slug: newSlug(v.name),
                category_id: Number(v.category_id),
                description: v.description,
                status: v.status,
                weight_grams: v.weight_grams,
                images: [],
              })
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
                    options={categories.map((c) => ({
                      label: c.name,
                      value: c.id,
                    }))}
                  />
                  <Select
                    label="Status"
                    registration={register('status')}
                    error={formState.errors['status']}
                    options={[
                      { label: 'Draft', value: 'draft' },
                      { label: 'Active', value: 'active' },
                    ]}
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
                  <Button
                    type="submit"
                    size="sm"
                    isLoading={createProduct.isPending}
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
            isError={productsQuery.isError}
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
              hint="Create a product, then add a photo, a price and the stock."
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
