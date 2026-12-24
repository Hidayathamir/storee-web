import { HttpResponse, http } from 'msw';

import { apiUrl, envelope, listEnvelope, mockProduct } from './shared';

const productList = [{ ...mockProduct }];

export const resetProducts = () => {
  productList.length = 0;
  productList.push({ ...mockProduct });
};

export const productHandlers = [
  http.get(apiUrl('/api/products'), ({ request }) => {
    const sellerId = new URL(request.url).searchParams.get('seller_id');
    const items = sellerId
      ? productList.filter((p) => p.seller_id === Number(sellerId))
      : productList;
    return listEnvelope([...items]);
  }),

  http.get(apiUrl('/api/products/_search'), ({ request }) => {
    const q = new URL(request.url).searchParams.get('q') ?? '';
    const items = mockProduct.name.toLowerCase().includes(q.toLowerCase())
      ? [mockProduct]
      : [];
    return envelope({ items, total: items.length, limit: 24, offset: 0 });
  }),

  http.get(apiUrl('/api/products/:id'), ({ params }) => {
    const product = productList.find((p) => p.id === Number(params.id));
    if (!product) {
      return HttpResponse.json(
        {
          data: null,
          paging: null,
          error_message: 'product not found',
          error_detail: 'product not found',
        },
        { status: 404 },
      );
    }
    return envelope(product);
  }),

  http.get(apiUrl('/api/products/:id/reviews'), () => listEnvelope([])),
  http.get(apiUrl('/api/products/:id/reviews/summary'), ({ params }) =>
    envelope({
      product_id: Number(params.id),
      average_rating: 0,
      review_count: 0,
    }),
  ),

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
  http.delete(apiUrl('/api/products/:id'), ({ params }) => {
    const index = productList.findIndex((p) => p.id === Number(params.id));
    if (index >= 0) productList.splice(index, 1);
    return envelope('deleted');
  }),
];
