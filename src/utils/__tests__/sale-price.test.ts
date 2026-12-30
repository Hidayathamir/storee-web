import { plural } from '../plural';
import { salePrice } from '../sale-price';

const variant = (price: number, sale?: number) => ({
  id: price,
  product_id: 1,
  sku: 'S',
  price,
  stock: 1,
  options: [],
  flash_sale_price: sale ?? null,
  flash_available: 0,
  created_at: '',
  updated_at: '',
});

test('the lowest sale price is shown with the price of the same variant', () => {
  const variants = [variant(200), variant(300, 90), variant(100, 95)];
  expect(salePrice({ price: 100, variants })).toEqual({
    now: 90,
    before: 300,
    percent: 70,
  });
});

test('a product without a sale has no price before', () => {
  expect(salePrice({ price: 100, variants: [variant(100)] })).toEqual({
    now: 100,
    before: undefined,
    percent: 0,
  });
});

test('a count of one has no s', () => {
  expect(plural(1, 'item')).toBe('1 item');
  expect(plural(2, 'item')).toBe('2 items');
});
