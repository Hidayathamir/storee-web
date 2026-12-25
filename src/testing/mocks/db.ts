// The reason this store exists is because mock handlers need shared mutable state across requests, so one module owns the maps and id counters.
import { resetMockState } from './handlers';
import { mockProduct, mockUser } from './handlers/shared';

// The reason these maps use numeric ids is because the real API returns numeric ids, so fixtures and created entities stay type-compatible.
export const db = {
  users: new Map<
    number,
    (typeof mockUser & { password: string }) | { [key: string]: unknown }
  >(),
  products: new Map<number, typeof mockProduct>(),
};

const counters = new Map<string, number>();

export function nextId(table: string): number {
  const next = (counters.get(table) ?? 1000) + 1;
  counters.set(table, next);
  return next;
}

// The reason seeding runs at server start is because the express mock server must serve fixtures before the first request, so reset and seed happen together.
export function initializeDb(): Promise<void> {
  resetMockState();
  db.users.clear();
  db.products.clear();
  counters.clear();
  db.users.set(mockUser.id, { ...mockUser, password: 'password1234' });
  db.products.set(mockProduct.id, mockProduct);
  return Promise.resolve();
}
