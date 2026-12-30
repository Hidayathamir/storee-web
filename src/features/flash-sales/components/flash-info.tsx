import { useQueryClient } from '@tanstack/react-query';
import { Zap } from 'lucide-react';

import { useCountdown } from '@/hooks/use-countdown';
import { ProductVariant } from '@/types/api';
import { formatDate, formatPrice } from '@/utils/format';

export const splitText = (
  quantity: number,
  item: Pick<ProductVariant, 'price' | 'flash_sale_price' | 'flash_available'>,
) =>
  item.flash_sale_price != null && quantity > item.flash_available
    ? `${item.flash_available} for ${formatPrice(item.flash_sale_price)} each, ${quantity - item.flash_available} for the normal price of ${formatPrice(item.price)}.`
    : undefined;

type FlashInfoProps = {
  variants: ProductVariant[];
  selected?: ProductVariant;
  quantity: number;
};

export const FlashInfo = ({ variants, selected, quantity }: FlashInfoProps) => {
  const queryClient = useQueryClient();
  const variant =
    selected ?? variants.find((item) => item.flash_sale_price != null);
  const isOnSale = variant?.flash_sale_price != null;
  const end = (isOnSale && variant?.flash_ends_at) || undefined;
  const { text, isOver } = useCountdown(end, () => {
    void queryClient.invalidateQueries({ queryKey: ['product'] });
  });
  if (!variant || !isOnSale || isOver) return null;
  const split = splitText(quantity, variant);
  return (
    <div className="space-y-1 text-sm">
      <p className="flex flex-wrap items-center gap-x-1 font-medium text-buy">
        <Zap className="size-4 fill-current" aria-hidden="true" />
        Flash sale
        {end && (
          <span className="tabular-nums">
            {text ? `ends in ${text}` : `until ${formatDate(end)}`}
          </span>
        )}
        {selected && <span>· {variant.flash_available} left</span>}
      </p>
      {selected && split && <p>{split}</p>}
    </div>
  );
};
