import { toId } from '../to-id';

test.each([
  ['12', 12],
  ['abc', 0],
  ['1.5', 0],
  ['-3', 0],
  ['0', 0],
  ['', 0],
  [undefined, 0],
  [null, 0],
  ['99999999999999999999', 0],
])('%s is the id %s', (text, id) => {
  expect(toId(text)).toBe(id);
});
