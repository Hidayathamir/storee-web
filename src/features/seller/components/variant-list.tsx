import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { z } from 'zod';

import { ActionMenu } from '@/components/ui/action-menu';
import { Button } from '@/components/ui/button';
import { Form, Input } from '@/components/ui/form';
import type { Product, ProductVariant } from '@/types/api';
import { cn } from '@/utils/cn';
import { confirmDelete } from '@/utils/confirm-delete';
import { formatPrice } from '@/utils/format';
import { randomId } from '@/utils/random-id';

import {
  useCreateVariant,
  useDeleteVariant,
  useProductVariants,
  useUpdateVariant,
} from '../api/products';
import { makeSku } from '../utils/make-sku';

const variantSchema = z.object({
  sku: z.string().min(1, 'Required').max(100),
  price: z.coerce.number<number | string>().min(0).int(),
  stock: z.coerce.number<number | string>().min(0).int(),
  option_name: z.string().max(50).optional(),
  option_value: z.string().max(50).optional(),
  extra_options: z.string().optional(),
});

// The reason a new variant needs its choice is because buyers cannot tell two variants without it apart.
const newVariantSchema = z.object({
  option_name: z.string().trim().min(1, 'Required').max(50),
  option_value: z.string().trim().min(1, 'Required').max(50),
  price: z.coerce.number<number | string>().min(1, 'At least 1').int(),
  stock: z.coerce.number<number | string>().min(0).int(),
  sku: z.string().trim().max(100),
});

const VariantRow = ({ variant }: { variant: ProductVariant }) => {
  const [editing, setEditing] = useState(false);
  const [shownStock, setShownStock] = useState(variant.stock);
  const updateVariant = useUpdateVariant();
  const deleteVariant = useDeleteVariant();
  if (editing) {
    return (
      <li className="rounded-md bg-muted p-3">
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
    <li className="flex items-center gap-3 py-2 text-sm">
      <span className="min-w-0 flex-1">
        <span className="block break-words font-medium">
          {variant.options.map((o) => `${o.name}: ${o.value}`).join(', ') ||
            variant.sku}
        </span>
        {variant.options.length > 0 && (
          <span className="block break-words text-xs text-muted-foreground">
            {variant.sku}
          </span>
        )}
      </span>
      <span className="shrink-0 text-right">
        <span className="block font-semibold">
          {formatPrice(variant.price)}
        </span>
        <span
          className={cn(
            'block text-xs',
            variant.stock === 0
              ? 'font-medium text-destructive'
              : 'text-muted-foreground',
          )}
        >
          {variant.stock === 0 ? 'Sold out' : `Stock ${variant.stock}`}
        </span>
      </span>
      <ActionMenu
        label={`Actions for variant ${variant.sku}`}
        isBusy={deleteVariant.isPending}
        actions={[
          {
            name: 'Edit variant',
            icon: Pencil,
            onSelect: () => {
              setShownStock(variant.stock);
              setEditing(true);
            },
          },
          {
            name: 'Delete variant',
            icon: Trash2,
            isDanger: true,
            onSelect: confirmDelete(() => deleteVariant.mutate(variant.id)),
          },
        ]}
      />
    </li>
  );
};

type VariantListProps = { product: Product; onAdd: () => void };

export const VariantList = ({ product, onAdd }: VariantListProps) => {
  const [adding, setAdding] = useState(false);
  const createVariant = useCreateVariant();
  // The reason variants load from the variants endpoint is because the product list returns empty variant arrays, so product.variants is always empty here.
  const variantsQuery = useProductVariants({ productId: product.id });
  const variants = variantsQuery.data?.items ?? [];
  const hasNameless =
    variants.length > 1 && variants.some((v) => !v.options.length);
  return (
    <div>
      <p className="text-sm font-medium">Variants</p>
      <ul className="divide-y">
        {variants.map((v) => (
          <VariantRow key={v.id} variant={v} />
        ))}
      </ul>
      {variantsQuery.isLoading && (
        <p className="text-sm text-muted-foreground">Loading variants…</p>
      )}
      {variantsQuery.isLoadingError && (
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
        !variantsQuery.isLoadingError &&
        variants.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No variants yet. Add one, so that buyers can buy this product.
          </p>
        )}
      {hasNameless && (
        <p role="status" className="mt-2 rounded-md bg-muted p-3 text-sm">
          A variant has no option yet, so buyers do not know what it is. Choose
          “Edit variant” and give it one.
        </p>
      )}
      {!adding ? (
        <Button
          size="sm"
          variant="outline"
          className="mt-2"
          onClick={() => {
            onAdd();
            setAdding(true);
          }}
        >
          Add variant
        </Button>
      ) : (
        <Form
          schema={newVariantSchema}
          options={{
            defaultValues: {
              option_name: variants.at(-1)?.options[0]?.name ?? '',
              option_value: '',
              price: variants.at(-1)?.price ?? '',
              stock: 1,
              sku: '',
            },
          }}
          onSubmit={(v) =>
            createVariant.mutate(
              {
                productId: product.id,
                body: {
                  sku:
                    v.sku ||
                    makeSku(
                      `${v.option_value} ${product.name}`,
                      randomId().slice(0, 8),
                    ),
                  price: v.price,
                  stock: v.stock,
                  options: [{ name: v.option_name, value: v.option_value }],
                },
              },
              { onSuccess: () => setAdding(false) },
            )
          }
        >
          {({ register, formState }) => (
            <>
              <Input
                label="Option name"
                hint="What the buyer chooses, for example Size or Colour."
                registration={register('option_name')}
                error={formState.errors['option_name']}
              />
              <Input
                label="Option value"
                hint="This variant, for example Large or Black."
                registration={register('option_value')}
                error={formState.errors['option_value']}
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
                label="Variant SKU"
                hint="Your own code for it. Empty means Storee makes one."
                registration={register('sku')}
                error={formState.errors['sku']}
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
