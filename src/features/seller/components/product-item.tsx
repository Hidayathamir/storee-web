import { Eye, ImageOff, Pencil, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { useNavigate } from 'react-router';

import { ActionMenu } from '@/components/ui/action-menu';
import { Button } from '@/components/ui/button';
import { Form, Input, Select, Textarea } from '@/components/ui/form';
import { ListRow } from '@/components/ui/list-row';
import { StatusBadge, StatusTone } from '@/components/ui/status-badge';
import { paths } from '@/config/paths';
import {
  flattenCategories,
  useCategories,
} from '@/features/categories/api/get-categories';
import type { Product } from '@/types/api';
import { confirmDelete } from '@/utils/confirm-delete';
import { formatPrice } from '@/utils/format';
import { plural } from '@/utils/plural';

import {
  useDeleteProduct,
  useProductVariants,
  useUpdateProduct,
} from '../api/products';
import { productSchema } from '../utils/product-schema';

import { ProductPhotos } from './product-photos';
import { VariantList } from './variant-list';

const TONES: Record<string, StatusTone> = { active: 'good', draft: 'quiet' };

export const ProductItem = ({ product }: { product: Product }) => {
  const navigate = useNavigate();
  const categoriesQuery = useCategories();
  const deleteProduct = useDeleteProduct();
  const updateProduct = useUpdateProduct();
  const variantsQuery = useProductVariants({ productId: product.id });
  const variants = variantsQuery.data?.items ?? [];
  // The reason a product without variants is open is because nobody can buy it before the seller adds one.
  const [opened, setOpened] = useState<boolean>();
  const isOpen = opened ?? (variantsQuery.isSuccess && variants.length === 0);
  const detailsId = useId();
  const [editing, setEditing] = useState(false);
  const categories = flattenCategories(categoriesQuery.data ?? []);
  const stock = variants.reduce((sum, variant) => sum + variant.stock, 0);
  if (editing) {
    return (
      <li className="bg-muted/40 p-4">
        <Form
          schema={productSchema}
          options={{
            defaultValues: {
              name: product.name,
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
                  slug: product.slug,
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
    <ListRow
      media={
        product.images?.[0] ? (
          <img
            src={product.images[0]}
            alt=""
            loading="lazy"
            decoding="async"
            className="size-14 shrink-0 rounded-md object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="flex size-14 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"
          >
            <ImageOff className="size-5" />
          </span>
        )
      }
      title={product.name}
      badge={
        <StatusBadge tone={TONES[product.status] ?? 'bad'}>
          <span className="capitalize">{product.status}</span>
        </StatusBadge>
      }
      actions={
        <>
          <Button
            size="sm"
            variant="outline"
            aria-expanded={isOpen}
            aria-controls={detailsId}
            onClick={() => setOpened(!isOpen)}
          >
            Price, stock, photos
          </Button>
          <ActionMenu
            label={`Actions for ${product.name}`}
            isBusy={deleteProduct.isPending}
            actions={[
              {
                name: 'Edit product',
                icon: Pencil,
                onSelect: () => setEditing(true),
              },
              {
                name: 'View in shop',
                icon: Eye,
                onSelect: () => navigate(paths.product.getHref(product.id)),
              },
              {
                name: 'Delete',
                icon: Trash2,
                isDanger: true,
                onSelect: confirmDelete(() => deleteProduct.mutate(product.id)),
              },
            ]}
          />
        </>
      }
      details={
        <div id={detailsId} hidden={!isOpen}>
          <div className="mt-3 space-y-4 border-t pt-3">
            <ProductPhotos product={product} />
            <VariantList product={product} onAdd={() => setOpened(true)} />
          </div>
        </div>
      }
    >
      <p>
        <span className="font-semibold">{formatPrice(product.price)}</span>
        {variantsQuery.isSuccess && variants.length > 0 && (
          <span
            className={
              stock === 0
                ? 'font-medium text-destructive'
                : 'text-muted-foreground'
            }
          >
            {' · '}
            {stock === 0 ? 'Sold out' : `Stock ${stock}`} ·{' '}
            {plural(variants.length, 'variant')}
          </span>
        )}
      </p>
      {product.removed_reason && (
        <p className="break-words text-destructive">
          Removed by an admin: {product.removed_reason}
        </p>
      )}
    </ListRow>
  );
};
