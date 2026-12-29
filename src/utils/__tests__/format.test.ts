import { formatSold } from '../format';

test('the sold count is short and never too high', () => {
  expect(formatSold(7)).toBe('7 sold');
  expect(formatSold(999)).toBe('999 sold');
  expect(formatSold(1299)).toBe('1.2K sold');
  expect(formatSold(25_000)).toBe('25K sold');
});
