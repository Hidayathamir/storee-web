import { http } from 'msw';

import { db, findUserByRequest, nextId } from '../db';

import { adminError } from './auth';
import { emitNotification } from './cart-orders';
import { apiUrl, envelope, errorEnvelope } from './shared';

const person = (id?: number) => {
  const user = db.users.get(Number(id));
  if (!user) return null;
  const { username, name, avatar_url } = user;
  return { id: user.id, username, name, avatar_url };
};

const closeReports = (matches: (report: { product_id: number }) => boolean) => {
  for (const report of db.productReports.values())
    if (matches(report)) report.resolved_at ??= new Date().toISOString();
};

export const productReportHandlers = [
  http.get(apiUrl('/api/products/_reports'), ({ request }) => {
    const error = adminError(request);
    if (error) return error;
    const resolved =
      new URL(request.url).searchParams.get('resolved') === 'true';
    const items = [...db.productReports.values()]
      .filter((report) => !!report.resolved_at === resolved)
      .sort((a, b) => b.id - a.id)
      .map(({ reporter_id, ...report }) => {
        const product = db.products.get(report.product_id);
        return {
          ...report,
          product_name: product?.name ?? '',
          product_image_url: product?.images[0] ?? '',
          product_status: product?.status ?? 'deleted',
          seller: person(product?.seller_id),
          reporter: person(reporter_id),
        };
      });
    return envelope({ items, has_more: false });
  }),
  http.put(
    apiUrl('/api/products/_reports/:id/resolve'),
    ({ request, params }) => {
      const error = adminError(request);
      if (error) return error;
      closeReports((r) => r === db.productReports.get(Number(params.id)));
      return envelope('ok');
    },
  ),
  http.post(
    apiUrl('/api/products/:id/reports'),
    async ({ request, params }) => {
      const user = findUserByRequest(request);
      if (!user) return errorEnvelope('unauthorized', 401);
      const product = db.products.get(Number(params.id));
      if (product?.status !== 'active')
        return errorEnvelope('product not found', 404);
      const isOpen = [...db.productReports.values()].some(
        (r) =>
          r.product_id === product.id &&
          r.reporter_id === user.id &&
          !r.resolved_at,
      );
      if (isOpen)
        return errorEnvelope('you reported this product already', 409);
      const body = (await request.json()) as { reason: string; note: string };
      const id = nextId('productReports');
      db.productReports.set(id, {
        id,
        product_id: product.id,
        reporter_id: user.id,
        reason: body.reason,
        note: body.note,
        resolved_at: null,
        created_at: new Date().toISOString(),
      });
      return envelope('ok');
    },
  ),
  http.put(apiUrl('/api/products/:id/removal'), async ({ request, params }) => {
    const error = adminError(request);
    if (error) return error;
    const { reason } = (await request.json()) as { reason: string };
    const product = db.products.get(Number(params.id));
    if (!product) return errorEnvelope('not found', 404);
    product.status = 'removed';
    product.removed_reason = reason;
    closeReports((report) => report.product_id === product.id);
    if (product.seller_id)
      emitNotification({
        user_id: product.seller_id,
        type: 'product_removed',
        title: 'Product removed',
        message: `An admin removed ${product.name}. Reason: ${reason}`,
        product_id: product.id,
      });
    return envelope('ok');
  }),
  http.delete(apiUrl('/api/products/:id/removal'), ({ request, params }) => {
    const error = adminError(request);
    if (error) return error;
    const product = db.products.get(Number(params.id));
    if (!product) return errorEnvelope('not found', 404);
    product.status = 'active';
    delete product.removed_reason;
    return envelope('ok');
  }),
];
