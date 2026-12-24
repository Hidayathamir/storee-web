import { http } from 'msw';

import { apiUrl, envelope, listEnvelope, mockProduct } from './shared';

export const productHandlers = [
  http.get(apiUrl('/api/products'), () => listEnvelope([mockProduct])),

  http.get(apiUrl('/api/products/_search'), ({ request }) => {
    const q = new URL(request.url).searchParams.get('q') ?? '';
    const items = mockProduct.name.toLowerCase().includes(q.toLowerCase())
      ? [mockProduct]
      : [];
    return envelope({ items, total: items.length, limit: 24, offset: 0 });
  }),

  http.get(apiUrl('/api/products/:id'), () => envelope(mockProduct)),

  http.get(apiUrl('/api/products/:id/reviews'), () => listEnvelope([])),

  http.get(apiUrl('/api/products/:id/wishlist/status'), () =>
    envelope({ wishlisted: false }),
  ),

  http.post(apiUrl('/api/products/:id/wishlist'), () =>
    envelope({
      id: 1,
      user_id: 1,
      product_id: mockProduct.id,
      product: mockProduct,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    }),
  ),

  http.delete(apiUrl('/api/products/:id/wishlist'), () => envelope('removed')),

  http.get(apiUrl('/api/categories'), () =>
    envelope([
      {
        id: 1,
        name: 'Tools',
        slug: 'tools',
        parent_id: null,
        children: [],
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
    ]),
  ),
];
