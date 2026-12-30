import type { ProductVariant } from '@/types/api';

import { variantName } from '../variant-name';

const variant = (sku: string, ...values: string[]) =>
  ({
    sku,
    options: values.map((value) => ({ name: 'Size', value })),
  }) as ProductVariant;

test('a buyer sees a code only when nothing else tells two variants apart', () => {
  const large = variant('A-1', 'Large');
  const plain = variant('B-2');
  const other = variant('C-3');
  expect(variantName(large, [large, plain])).toBe('Large');
  expect(variantName(plain, [large, plain])).toBe('Standard');
  expect(variantName(plain, [plain, other])).toBe('B-2');
});
