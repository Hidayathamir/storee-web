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

test.each([
  ['1', 'Too many tries. Try again in 1 second.'],
  ['45', 'Too many tries. Try again in 45 seconds.'],
  ['90', 'Too many tries. Try again in 90 seconds.'],
  ['91', 'Too many tries. Try again in 2 minutes.'],
  ['300', 'Too many tries. Try again in 5 minutes.'],
  [undefined, 'Too many tries. Wait a moment, then try again.'],
  ['0', 'Too many tries. Wait a moment, then try again.'],
  [
    'Fri, 01 Jan 2027 10:00:00 GMT',
    'Too many tries. Wait a moment, then try again.',
  ],
])('a blocked user with the wait time %s reads how long', (wait, want) => {
  expect(errorText('too many requests', 429, wait)).toBe(want);
  expect(errorText('too many login attempts, try again later', 429, wait)).toBe(
    want,
  );
});
