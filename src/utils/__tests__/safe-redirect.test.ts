import { safeRedirect } from '../safe-redirect';

test.each([
  '//evil.com',
  '/\\evil.com',
  '/\t/evil.com',
  '/\n/evil.com',
  'https://evil.com',
  'javascript:alert(1)',
  'app',
  '',
  null,
])('%j does not leave the site', (raw) => {
  expect(safeRedirect(raw, '/app')).toBe('/app');
});

test('a page of this site keeps its query', () => {
  expect(safeRedirect('/app/chats/2?product=1')).toBe('/app/chats/2?product=1');
});
