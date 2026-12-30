import { Voucher } from '@/types/api';
import { formatPrice } from '@/utils/format';

type Discount = Pick<Voucher, 'discount_type' | 'discount_value' | 'min_spend'>;

export const discountText = (voucher: Discount) => {
  const least = voucher.min_spend
    ? ` from ${formatPrice(voucher.min_spend)}`
    : '';
  if (voucher.discount_type === 'percent')
    return `${voucher.discount_value}% off${least}`;
  const amount = formatPrice(voucher.discount_value);
  return voucher.discount_type === 'shipping'
    ? `Free shipping, up to ${amount}${least}`
    : `${amount} off${least}`;
};
