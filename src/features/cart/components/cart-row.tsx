import { Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { Button } from '@/components/ui/button';
import { QuantityInput } from '@/components/ui/form';
import { paths } from '@/config/paths';
import { splitText } from '@/features/flash-sales/components/flash-info';
import { CartItem } from '@/types/api';
import { formatPrice } from '@/utils/format';

import { useRemoveCartItem, useUpdateCartItem } from '../api/cart';
import { canBuy } from '../can-buy';

import { CartCheckbox } from './cart-checkbox';

type CartRowProps = {
  item: CartItem;
  isChosen: boolean;
  onChoose: (isChosen: boolean) => void;
};

export const CartRow = ({ item, isChosen, onChoose }: CartRowProps) => {
  const updateItem = useUpdateCartItem();
  const removeItem = useRemoveCartItem();
  // The reason the number is kept here is because it must change at once, before the server answers.
  const [quantity, setQuantity] = useState(item.quantity);
  const isSaving = updateItem.isPending;
  useEffect(() => {
    if (!isSaving) setQuantity(item.quantity);
  }, [item.quantity, isSaving]);

  const name = item.unavailable
    ? 'This item is no longer available'
    : item.product_name;
  const isOnSale =
    item.flash_sale_price != null && item.flash_sale_price < item.price;

  const split = isOnSale && splitText(quantity, item);
  const isSoldOut = !item.unavailable && item.stock < 1;
  const isTooMany = !item.unavailable && !isSoldOut && quantity > item.stock;

  return (
    <li className="flex gap-1 border-t py-3 pr-3 sm:pr-4">
      <CartCheckbox
        label={`Buy ${name}`}
        checked={isChosen}
        disabled={!canBuy(item)}
        onChange={onChoose}
      />
      {item.image_url ? (
        <img
          src={item.image_url}
          alt=""
          loading="lazy"
          decoding="async"
          className="size-20 shrink-0 rounded-md object-cover sm:size-24"
        />
      ) : (
        <div
          aria-hidden="true"
          className="flex size-20 shrink-0 items-center justify-center rounded-md bg-muted text-xs text-muted-foreground sm:size-24"
        >
          No image
        </div>
      )}
      <div className="ml-2 flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          {item.unavailable ? (
            <p className="text-sm font-medium text-destructive">{name}</p>
          ) : (
            <Link
              to={paths.product.getHref(item.product_id)}
              className="line-clamp-2 break-words text-sm font-medium hover:underline"
            >
              {name}
            </Link>
          )}
          <Button
            size="icon"
            variant="ghost"
            className="-mr-2 -mt-2 shrink-0 text-muted-foreground hover:text-destructive"
            isLoading={removeItem.isPending}
            onClick={() => removeItem.mutate(item.id)}
          >
            {!removeItem.isPending && (
              <Trash2 className="size-5" aria-hidden="true" />
            )}
            <span className="sr-only">Remove</span>
          </Button>
        </div>
        {!!item.options?.length && (
          <p className="break-words text-xs text-muted-foreground">
            {item.options.map((o) => `${o.name}: ${o.value}`).join(', ')}
          </p>
        )}
        {!item.unavailable && (
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <span className="font-bold text-buy">
              {formatPrice(item.flash_sale_price ?? item.price)}
            </span>
            {isOnSale && (
              <span className="text-xs text-muted-foreground line-through">
                {formatPrice(item.price)}
              </span>
            )}
          </p>
        )}
        {isSoldOut && (
          <p className="text-sm font-medium text-destructive">Sold out</p>
        )}
        {isTooMany && (
          <p className="text-sm font-medium text-destructive">
            Only {item.stock} left. Take fewer to buy it.
          </p>
        )}
        {split && <p className="text-xs text-muted-foreground">{split}</p>}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
          <QuantityInput
            label="Quantity"
            value={quantity}
            max={item.stock || undefined}
            disabled={item.unavailable || isSoldOut}
            onChange={(next) => {
              setQuantity(next);
              updateItem.mutate({ id: item.id, quantity: next });
            }}
          />
          <span className="text-sm font-semibold">
            {formatPrice(item.subtotal)}
          </span>
        </div>
      </div>
    </li>
  );
};
