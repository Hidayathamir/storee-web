import { http } from 'msw';

import { StoredBundleDeal, db, findUserByRequest, nextId } from '../db';

import { apiUrl, envelope, errorEnvelope } from './shared';

const runningDeals = () => {
  const now = new Date().toISOString();
  return [...db.bundleDeals.values()].filter(
    (deal) => deal.starts_at <= now && deal.ends_at > now,
  );
};

export const bundleDiscounts = (
  items: { product_id: number; quantity: number; price: number }[],
) => {
  const bySeller = new Map<number, number>();
  for (const deal of runningDeals()) {
    const rows = items.filter((i) => deal.product_ids.includes(i.product_id));
    const quantity = rows.reduce((sum, i) => sum + i.quantity, 0);
    const amount = rows.reduce((sum, i) => sum + i.quantity * i.price, 0);
    if (quantity < deal.min_quantity) continue;
    const discount = Math.floor((amount * deal.percent) / 100);
    bySeller.set(
      deal.seller_id,
      (bySeller.get(deal.seller_id) ?? 0) + discount,
    );
  }
  const total = [...bySeller.values()].reduce((sum, value) => sum + value, 0);
  return { bySeller, total };
};

const toDeal = ({ product_ids, ...deal }: StoredBundleDeal) => ({
  ...deal,
  products: product_ids.flatMap((id) => db.products.get(id) ?? []),
});

export const bundleDealHandlers = [
  http.get(apiUrl('/api/bundle-deals'), ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const items = [...db.bundleDeals.values()]
      .filter((deal) => deal.seller_id === user.id)
      .sort((a, b) => b.id - a.id);
    return envelope({ items: items.map(toDeal) });
  }),
  http.post(apiUrl('/api/bundle-deals'), async ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const body = (await request.json()) as Omit<
      StoredBundleDeal,
      'id' | 'seller_id'
    >;
    const isTaken = [...db.bundleDeals.values()].some(
      (deal) =>
        deal.starts_at < body.ends_at &&
        deal.ends_at > body.starts_at &&
        deal.product_ids.some((id) => body.product_ids.includes(id)),
    );
    if (isTaken)
      return errorEnvelope('a product is in another deal at this time', 409);
    const id = nextId('bundleDeals');
    db.bundleDeals.set(id, { ...body, id, seller_id: user.id });
    return envelope('ok');
  }),
  http.delete(apiUrl('/api/bundle-deals/:id'), ({ params }) => {
    db.bundleDeals.delete(Number(params.id));
    return envelope('ok');
  }),
  http.get(apiUrl('/api/products/:id/bundle-deals'), ({ params }) =>
    envelope({
      items: runningDeals()
        .filter((deal) => deal.product_ids.includes(Number(params.id)))
        .map(toDeal),
    }),
  ),
];
