import { CartItem } from '@/types/api';

// The reason the quantity counts is because the API refuses an order with more than the stock.
export const canBuy = (item: CartItem) =>
  !item.unavailable && item.stock >= item.quantity;
