import { formatDay } from '@/utils/format';

import { useShopVouchers } from '../api/vouchers';
import { discountText } from '../utils/discount-text';

type ShopVouchersProps = { sellerId?: number };

export const ShopVouchers = ({ sellerId }: ShopVouchersProps) => {
  const vouchers = useShopVouchers(sellerId).data?.items ?? [];
  // The reason nothing shows without vouchers is because it is an extra, and the page works without it.
  if (vouchers.length === 0) return null;
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-medium">Vouchers of this shop</h2>
      <ul className="flex snap-x gap-2 overflow-x-auto pb-1">
        {vouchers.map((voucher) => (
          <li
            key={voucher.id}
            className="w-56 shrink-0 snap-start rounded border border-dashed border-buy p-3 text-sm"
          >
            <span className="block font-medium text-buy">
              {discountText(voucher)}
            </span>
            <span className="block break-words text-xs text-muted-foreground">
              {voucher.code} · until {formatDay(voucher.expires_at)}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        You can use one at checkout.
      </p>
    </section>
  );
};
