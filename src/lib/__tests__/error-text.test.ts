import { errorText } from '../error-text';

test.each([
  [undefined, undefined, /cannot reach Storee/],
  ['pq: broken', 500, /has a problem/],
  ['Bad Request', 400, /form is not right/],
  ['insufficient stock', 409, /not enough stock/],
  [
    'you cannot buy your own product',
    400,
    /^You cannot buy your own product\.$/,
  ],
])('%s with %s is clear for a user', (message, status, want) => {
  expect(errorText(message, status)).toMatch(want);
});
