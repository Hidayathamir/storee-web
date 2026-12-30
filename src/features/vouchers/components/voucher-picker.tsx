import { useState } from 'react';

import { Button } from '@/components/ui/button';
import type { CartVoucher } from '@/types/api';
import { cn } from '@/utils/cn';
import { formatDay, formatPrice } from '@/utils/format';

import { discountText } from '../utils/discount-text';

const SHOWN = 3;

const reasonText = (voucher: CartVoucher) =>
  voucher.reason === 'voucher minimum spend not met'
    ? `Your cart is below ${formatPrice(voucher.min_spend)}`
    : voucher.reason;

type VoucherPickerProps = {
  vouchers: CartVoucher[];
  chosen: string[];
  onToggle: (voucher: CartVoucher) => void;
};

export const VoucherPicker = ({
  vouchers,
  chosen,
  onToggle,
}: VoucherPickerProps) => {
  const [showAll, setShowAll] = useState(false);
  if (vouchers.length === 0) return null;
  const shown = showAll ? vouchers : vouchers.slice(0, SHOWN);
  return (
    <div className="mt-2">
      <ul className="grid gap-2 sm:grid-cols-2" aria-label="Your vouchers">
        {shown.map((voucher) => {
          const isChosen = chosen.includes(voucher.code);
          return (
            <li key={voucher.id}>
              <button
                type="button"
                aria-pressed={isChosen}
                disabled={!!voucher.reason}
                onClick={() => onToggle(voucher)}
                className={cn(
                  'flex min-h-16 w-full items-center justify-between gap-3 rounded border border-dashed p-3 text-left text-sm',
                  isChosen
                    ? 'border-solid border-primary bg-accent'
                    : 'enabled:hover:bg-accent',
                  voucher.reason && 'opacity-60',
                )}
              >
                <span className="min-w-0">
                  <span className="block font-medium">
                    {discountText(voucher)}
                  </span>
                  <span className="block break-words text-xs text-muted-foreground">
                    {reasonText(voucher) ||
                      `${voucher.code} · until ${formatDay(voucher.expires_at)}`}
                  </span>
                </span>
                {!voucher.reason && (
                  <span className="shrink-0 font-medium text-primary underline underline-offset-4">
                    {isChosen ? 'Remove' : 'Use'}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {vouchers.length > SHOWN && (
        <Button
          variant="link"
          size="sm"
          className="px-0"
          onClick={() => setShowAll(!showAll)}
        >
          {showAll ? 'Show fewer' : `Show all ${vouchers.length} vouchers`}
        </Button>
      )}
    </div>
  );
};
