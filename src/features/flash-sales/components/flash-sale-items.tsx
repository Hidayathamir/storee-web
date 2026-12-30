import { Plus } from 'lucide-react';
import { useFieldArray, UseFormReturn } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/form';
import { formatPrice } from '@/utils/format';

import { FlashSaleInput, FlashSaleOutput, VariantInfo } from '../utils/schema';

const MAX_ITEMS = 100;
export const EMPTY_ITEM = { variant_id: '', flash_price: '', flash_stock: '' };

type FlashSaleItemsProps = {
  form: UseFormReturn<FlashSaleInput, unknown, FlashSaleOutput>;
  variantMap: Map<number, VariantInfo>;
  isLoading: boolean;
};

export const FlashSaleItems = ({
  form,
  variantMap,
  isLoading,
}: FlashSaleItemsProps) => {
  const { control, register, watch, formState } = form;
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'variants',
  });
  const chosen = watch('variants').map((item) => Number(item.variant_id));
  const emptyLabel = isLoading
    ? 'Loading products…'
    : variantMap.size === 0
      ? 'Add a product first'
      : 'Choose a product';
  return (
    <>
      {fields.map((field, i) => {
        const errors = formState.errors.variants?.[i];
        const info = variantMap.get(chosen[i]);
        return (
          <fieldset key={field.id} className="space-y-4 rounded border p-3">
            <legend className="px-1 text-sm font-medium">
              Product {i + 1}
            </legend>
            <Select
              label="Product"
              registration={register(`variants.${i}.variant_id`)}
              error={errors?.variant_id}
              options={[
                { label: emptyLabel, value: '' },
                ...[...variantMap].map(([id, { name }]) => ({
                  label: name,
                  value: id,
                  disabled: chosen.includes(id) && chosen[i] !== id,
                })),
              ]}
            />
            <Input
              label="Flash price"
              type="number"
              hint={info && `The normal price is ${formatPrice(info.price)}.`}
              registration={register(`variants.${i}.flash_price`)}
              error={errors?.flash_price}
            />
            <Input
              label="Flash stock"
              type="number"
              hint={
                info
                  ? `How many you sell for this price. ${info.stock} are in stock.`
                  : 'How many you sell for this price.'
              }
              registration={register(`variants.${i}.flash_stock`)}
              error={errors?.flash_stock}
            />
            {fields.length > 1 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => remove(i)}
              >
                Remove product {i + 1}
              </Button>
            )}
          </fieldset>
        );
      })}
      {fields.length < Math.min(MAX_ITEMS, variantMap.size) && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          icon={<Plus className="size-4" aria-hidden="true" />}
          onClick={() => append(EMPTY_ITEM)}
        >
          Add another product
        </Button>
      )}
    </>
  );
};
