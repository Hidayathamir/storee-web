import { z } from 'zod';

import '../form-messages';

const messageOf = (schema: z.ZodType, value: unknown) =>
  schema.safeParse(value).error?.issues[0].message;

test('a form error tells the user what to do', () => {
  const price = z.coerce.number().int().min(1).max(100);
  expect(messageOf(price, '0')).toBe('Use 1 or more');
  expect(messageOf(price, '101')).toBe('Use 100 or less');
  expect(messageOf(price, '1.5')).toBe('Use a whole number');
  expect(messageOf(price, 'abc')).toBe('Use a number');
  expect(messageOf(price, '5')).toBeUndefined();
  expect(messageOf(z.string().max(3), 'long')).toBe(
    'Use 3 or fewer characters',
  );
  expect(messageOf(z.string().min(3), 'ab')).toBe('Use 3 or more characters');
  expect(messageOf(z.string(), undefined)).toBe('Required');
  expect(messageOf(z.string().min(3, 'Own text'), 'ab')).toBe('Own text');
});
