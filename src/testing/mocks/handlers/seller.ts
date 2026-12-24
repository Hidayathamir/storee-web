import { http } from 'msw';

import {
  apiUrl,
  envelope,
  listEnvelope,
  mockProduct,
  mockUser,
} from './shared';

export const sellerHandlers = [
  http.post(apiUrl('/api/products'), async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return envelope({ ...mockProduct, ...body, id: 42 });
  }),
  http.put(apiUrl('/api/products/:id'), async ({ request, params }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return envelope({ ...mockProduct, ...body, id: Number(params.id) });
  }),
  http.delete(apiUrl('/api/products/:id'), () => envelope('deleted')),
  http.post(apiUrl('/api/products/:id/variants'), async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return envelope({
      ...mockProduct.variants[0],
      ...body,
      id: 99,
      product_id: mockProduct.id,
      options: (body.options as unknown[]) ?? [],
    });
  }),
  http.get(apiUrl('/api/products/:id/variants'), () =>
    listEnvelope(mockProduct.variants),
  ),
  http.put(apiUrl('/api/variants/:id'), async ({ request, params }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return envelope({
      ...mockProduct.variants[0],
      ...body,
      id: Number(params.id),
    });
  }),
  http.delete(apiUrl('/api/variants/:id'), () => envelope('deleted')),
  http.post(apiUrl('/api/products/:id/images'), () =>
    envelope({
      ...mockProduct,
      images: ['http://localhost:23001/image/x.png'],
    }),
  ),
  http.post(apiUrl('/api/products/_reindex'), () => envelope({ indexed: 1 })),

  http.post(apiUrl('/api/categories'), async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return envelope({
      id: 5,
      name: body.name,
      slug: body.slug,
      parent_id: (body.parent_id as number) ?? null,
      children: [],
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    });
  }),
  http.put(apiUrl('/api/categories/:id'), async ({ request, params }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return envelope({
      id: Number(params.id),
      name: body.name,
      slug: body.slug,
      parent_id: null,
      children: [],
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    });
  }),
  http.delete(apiUrl('/api/categories/:id'), () => envelope('deleted')),

  http.post(
    apiUrl('/api/orders/:id/shipments'),
    async ({ request, params }) => {
      const body = (await request.json()) as Record<string, unknown>;
      return envelope({
        id: 1,
        order_id: Number(params.id),
        courier: body.courier,
        service: body.service ?? '',
        tracking_number: body.tracking_number,
        status: 'shipped',
        shipped_at: '2026-01-01T00:00:00Z',
        delivered_at: null,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      });
    },
  ),

  http.post(apiUrl('/api/users/:id/follow'), ({ params }) =>
    envelope({ id: 1, seller_id: Number(params.id) }),
  ),
  http.delete(apiUrl('/api/users/:id/follow'), () => envelope('removed')),
  http.get(apiUrl('/api/users/:id/follow/status'), () =>
    envelope({ following: false }),
  ),
  http.get(apiUrl('/api/users/:id/followers'), () =>
    listEnvelope([
      {
        id: mockUser.id,
        username: mockUser.username,
        name: mockUser.name,
        avatar_url: '',
        bio: '',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
    ]),
  ),
  http.get(apiUrl('/api/users/:id/following'), () => listEnvelope([])),
];
