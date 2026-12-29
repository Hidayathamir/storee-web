import { useState } from 'react';
import { Link } from 'react-router';
import { z } from 'zod';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { Form, Input, Select, Textarea } from '@/components/ui/form';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import {
  flattenCategories,
  useCategories,
} from '@/features/categories/api/get-categories';
import { useProducts } from '@/features/products/api/get-products';
import {
  useCreateProduct,
  useCreateVariant,
  useDeleteProduct,
  useDeleteVariant,
  useUpdateProduct,
  useUpdateVariant,
  useUploadProductImage,
  useDeleteProductImage,
  useProductVariants,
} from '@/features/seller/api/products';
import { useUser } from '@/lib/auth';
import type { Product, ProductVariant } from '@/types/api';
import { confirmDelete } from '@/utils/confirm-delete';
import { formatPrice } from '@/utils/format';

const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const productSchema = z.object({
  name: z.string().min(1, 'Required').max(255),
  slug: z.string().min(1, 'Required').max(255),
  category_id: z.coerce.number<number | string>(),
  description: z.string().max(5000).optional(),
  status: z.enum(['draft', 'active']),
  weight_grams: z.coerce.number<number | string>().int().min(1).max(100000),
});

const variantSchema = z.object({
  sku: z.string().min(1, 'Required').max(100),
  price: z.coerce.number<number | string>().min(0).int(),
  stock: z.coerce.number<number | string>().min(0).int(),
  option_name: z.string().max(50).optional(),
  option_value: z.string().max(50).optional(),
  extra_options: z.string().optional(),
});

const VariantRow = ({ variant }: { variant: ProductVariant }) => {
  const [editing, setEditing] = useState(false);
  const [shownStock, setShownStock] = useState(variant.stock);
  const updateVariant = useUpdateVariant();
  const deleteVariant = useDeleteVariant();
  if (editing) {
    return (
      <li className="rounded border bg-muted/40 p-2">
        <Form
          schema={variantSchema}
          options={{
            defaultValues: {
              sku: variant.sku,
              price: variant.price,
              stock: shownStock,
              option_name: variant.options[0]?.name ?? '',
              option_value: variant.options[0]?.value ?? '',
              extra_options: JSON.stringify(variant.options.slice(1)),
            },
          }}
          onSubmit={(v) =>
            updateVariant.mutate(
              {
                id: variant.id,
                body: {
                  sku: v.sku,
                  price: Number(v.price),
                  // The reason unchanged stock is left out is because orders may have lowered it since the form opened.
                  ...(Number(v.stock) !== shownStock && {
                    stock: Number(v.stock),
                    expected_stock: shownStock,
                  }),
                  options: [
                    ...(v.option_name && v.option_value
                      ? [{ name: v.option_name, value: v.option_value }]
                      : []),
                    // The reason extra options round-trip as JSON here is because the edit form only exposes one name/value pair, so the rest must be preserved verbatim instead of dropped.
                    ...((() => {
                      try {
                        const parsed = JSON.parse(v.extra_options ?? '[]');
                        return Array.isArray(parsed) ? parsed : [];
                      } catch {
                        return [];
                      }
                    })() as { name: string; value: string }[]),
                  ],
                },
              },
              { onSuccess: () => setEditing(false) },
            )
          }
        >
          {({ register, formState }) => (
            <>
              <Input
                label="SKU"
                registration={register('sku')}
                error={formState.errors['sku']}
              />
              <Input
                label="Price"
                type="number"
                registration={register('price')}
                error={formState.errors['price']}
              />
              <Input
                label="Stock"
                type="number"
                registration={register('stock')}
                error={formState.errors['stock']}
              />
              <Input
                label="Option name"
                registration={register('option_name')}
                error={formState.errors['option_name']}
              />
              <Input
                label="Option value"
                registration={register('option_value')}
                error={formState.errors['option_value']}
              />
              <Button
                type="submit"
                size="sm"
                isLoading={updateVariant.isPending}
              >
                Save variant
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
    <li className="flex flex-wrap items-center gap-2 text-sm">
      <span className="font-medium">{variant.sku}</span>
      <span>
        {formatPrice(variant.price)} · stock {variant.stock}
      </span>
      {variant.options.map((o) => (
        <span key={o.name} className="text-muted-foreground">
          {o.name}: {o.value}
        </span>
      ))}
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          setShownStock(variant.stock);
          setEditing(true);
        }}
      >
        Edit variant
      </Button>
      <Button
        size="sm"
        variant="destructive"
        isLoading={deleteVariant.isPending}
        onClick={confirmDelete(() => deleteVariant.mutate(variant.id))}
      >
        Delete variant
      </Button>
    </li>
  );
};

const VariantManager = ({ product }: { product: Product }) => {
  const [adding, setAdding] = useState(false);
  const createVariant = useCreateVariant();
  // The reason variants load from the variants endpoint is because the product list returns empty variant arrays, so product.variants is always empty here.
  const variantsQuery = useProductVariants({ productId: product.id });
  const variants = variantsQuery.data?.items ?? [];
  return (
    <div className="mt-2 w-full border-t pt-2">
      <p className="text-sm font-medium">Variants</p>
      <ul className="mt-1 space-y-1">
        {variants.map((v) => (
          <VariantRow key={v.id} variant={v} />
        ))}
      </ul>
      {variantsQuery.isLoading && (
        <p className="text-sm text-muted-foreground">Loading variants…</p>
      )}
      {variantsQuery.isError && (
        <p className="text-sm text-destructive">
          Could not load variants.{' '}
          <button
            type="button"
            className="underline"
            onClick={() => variantsQuery.refetch()}
          >
            Try again
          </button>
        </p>
      )}
      {!variantsQuery.isLoading &&
        !variantsQuery.isError &&
        variants.length === 0 && (
          <p className="text-sm text-muted-foreground">No variants yet.</p>
        )}
      {!adding ? (
        <Button
          size="sm"
          variant="outline"
          className="mt-2"
          onClick={() => setAdding(true)}
        >
          Add variant
        </Button>
      ) : (
        <Form
          schema={variantSchema}
          options={{
            defaultValues: {
              sku: '',
              price: 0,
              stock: 0,
              option_name: '',
              option_value: '',
            },
          }}
          onSubmit={(v) =>
            createVariant.mutate(
              {
                productId: product.id,
                body: {
                  sku: v.sku,
                  price: Number(v.price),
                  stock: Number(v.stock),
                  options:
                    v.option_name && v.option_value
                      ? [{ name: v.option_name, value: v.option_value }]
                      : [],
                },
              },
              { onSuccess: () => setAdding(false) },
            )
          }
        >
          {({ register, formState }) => (
            <>
              <Input
                label="Variant SKU"
                registration={register('sku')}
                error={formState.errors['sku']}
              />
              <Input
                label="Variant price"
                type="number"
                registration={register('price')}
                error={formState.errors['price']}
              />
              <Input
                label="Variant stock"
                type="number"
                registration={register('stock')}
                error={formState.errors['stock']}
              />
              <Input
                label="Option name"
                registration={register('option_name')}
                error={formState.errors['option_name']}
              />
              <Input
                label="Option value"
                registration={register('option_value')}
                error={formState.errors['option_value']}
              />
              <Button
                type="submit"
                size="sm"
                isLoading={createVariant.isPending}
              >
                Save variant
              </Button>{' '}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setAdding(false)}
              >
                Cancel
              </Button>
            </>
          )}
        </Form>
      )}
    </div>
  );
};

const ProductRow = ({ product }: { product: Product }) => {
  const categoriesQuery = useCategories();
  const deleteProduct = useDeleteProduct();
  const updateProduct = useUpdateProduct();
  const uploadImage = useUploadProductImage();
  const [uploadError, setUploadError] = useState('');
  const deleteImage = useDeleteProductImage();
  const [editing, setEditing] = useState(false);
  const categories = flattenCategories(categoriesQuery.data ?? []);
  if (editing) {
    return (
      <li className="rounded border bg-muted/40 p-3">
        <Form
          schema={productSchema}
          options={{
            defaultValues: {
              name: product.name,
              slug: product.slug,
              category_id: product.category_id,
              description: product.description ?? '',
              // The reason a banned product counts as active is because it must come back when the ban of its seller ends.
              status: product.status === 'draft' ? 'draft' : 'active',
              weight_grams: product.weight_grams,
            },
          }}
          onSubmit={(v) =>
            updateProduct.mutate(
              {
                id: product.id,
                body: {
                  name: v.name,
                  slug: v.slug,
                  category_id: Number(v.category_id),
                  description: v.description,
                  status: v.status as 'draft' | 'active',
                  weight_grams: v.weight_grams,
                },
              },
              { onSuccess: () => setEditing(false) },
            )
          }
        >
          {({ register, formState }) => (
            <>
              <Input
                label="Product name"
                registration={register('name')}
                error={formState.errors['name']}
              />
              <Input
                label="Product slug"
                registration={register('slug')}
                error={formState.errors['slug']}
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
                isLoading={updateProduct.isPending}
              >
                Save product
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
    <li className="flex flex-wrap items-center gap-3 rounded border bg-card p-3">
      {product.images?.length ? (
        <div className="flex flex-wrap gap-2">
          {product.images.map((src) => (
            <span key={src} className="relative shrink-0">
              <img
                src={src}
                alt=""
                loading="lazy"
                decoding="async"
                className="size-12 rounded-md object-cover"
              />
              <button
                type="button"
                aria-label={`Remove image for ${product.name}`}
                disabled={deleteImage.isPending}
                onClick={confirmDelete(() =>
                  deleteImage.mutate({ productId: product.id, imageUrl: src }),
                )}
                className="absolute -right-2 -top-2 flex size-11 items-center justify-center rounded-full bg-destructive text-destructive-foreground shadow-sm"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      ) : (
        <span
          aria-hidden="true"
          className="flex size-12 shrink-0 items-center justify-center rounded-md bg-muted text-[10px] text-muted-foreground"
        >
          No image
        </span>
      )}
      <span className="font-medium">{product.name}</span>
      <span className="text-sm text-muted-foreground">
        {product.status}
        {product.removed_reason &&
          ` by an admin: ${product.removed_reason}`} ·{' '}
        {formatPrice(product.price)}
      </span>
      <label
        className="flex min-h-11 items-center gap-2 text-sm"
        htmlFor={`upload-${product.id}`}
      >
        Upload image
        <input
          id={`upload-${product.id}`}
          type="file"
          accept="image/*"
          className="min-h-11"
          aria-label={`Upload image for ${product.name}`}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            // The reason size and type are checked here is because the backend rejects non-images and oversized files, and the mutation error toast alone does not explain which file failed.
            if (!f.type.startsWith('image/')) {
              setUploadError('Please choose an image file.');
              return;
            }
            if (f.size > 10 * 1024 * 1024) {
              setUploadError('Image must be 10MB or smaller.');
              return;
            }
            setUploadError('');
            uploadImage.mutate(
              { productId: product.id, file: f },
              {
                onError: (err) =>
                  setUploadError(err.message || 'Upload failed.'),
              },
            );
          }}
        />
      </label>
      {uploadError && (
        <p className="w-full text-xs text-destructive" role="alert">
          {uploadError}
        </p>
      )}
      <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
        Edit product
      </Button>
      <Button
        size="sm"
        variant="destructive"
        isLoading={deleteProduct.isPending}
        onClick={confirmDelete(() => deleteProduct.mutate(product.id))}
      >
        Delete
      </Button>
      <VariantManager product={product} />
    </li>
  );
};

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
    <ContentLayout title="Seller — Products">
      <Head title="Seller products" />
      {userQuery.data && (
        <Link
          to={paths.shop.getHref(userQuery.data.id)}
          className="mb-4 inline-flex min-h-11 items-center text-sm text-primary hover:underline"
        >
          View my shop
        </Link>
      )}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="h-fit rounded border bg-card p-4">
          <h2 className="font-semibold">Create product</h2>
          <Form
            schema={productSchema}
            options={{
              defaultValues: {
                name: '',
                slug: '',
                description: '',
                weight_grams: 1000,
              } as z.infer<typeof productSchema>,
            }}
            onSubmit={(v) =>
              createProduct.mutate({
                name: v.name,
                slug: v.slug,
                category_id: Number(v.category_id),
                description: v.description,
                status: v.status,
                weight_grams: v.weight_grams,
                images: [],
              })
            }
          >
            {({ register, formState, watch, setValue }) => {
              const name = watch('name');
              return (
                <>
                  <Input
                    label="Name"
                    registration={register('name', {
                      onChange: (e) =>
                        setValue(
                          'slug',
                          slugify((e.target as HTMLInputElement).value),
                          { shouldValidate: true },
                        ),
                    })}
                    error={formState.errors['name']}
                  />
                  <Input
                    label="Slug (auto-generated)"
                    registration={register('slug')}
                    error={formState.errors['slug']}
                  />
                  <p className="text-sm text-muted-foreground">
                    Preview: {slugify(name ?? '') || 'your-product-name'}
                  </p>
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
        </section>

        <section className="lg:col-span-2">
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
          <ul className="space-y-2">
            {products.map((p) => (
              <ProductRow key={p.id} product={p} />
            ))}
          </ul>
          {products.length === 0 && !productsQuery.isLoading && (
            <p className="text-sm text-muted-foreground">No products yet.</p>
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
