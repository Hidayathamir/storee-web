import { Voucher } from '@/types/api';
import { formatPrice } from '@/utils/format';

type Discount = Pick<
  Voucher,
  'discount_type' | 'discount_value' | 'min_spend' | 'max_discount'
>;

export const discountText = (voucher: Discount) => {
  const least = voucher.min_spend
    ? ` from ${formatPrice(voucher.min_spend)}`
    : '';
  const most = voucher.max_discount
    ? `, up to ${formatPrice(voucher.max_discount)},`
    : '';
  if (voucher.discount_type === 'percent')
    return `${voucher.discount_value}% off${most}${least}`.replace(/,$/, '');
  const amount = formatPrice(voucher.discount_value);
  return voucher.discount_type === 'shipping'
    ? `Free shipping, up to ${amount}${least}`
    : `${amount} off${least}`;
};
