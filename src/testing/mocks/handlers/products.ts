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
    const sp = new URL(request.url).searchParams;
    const q = sp.get('q') ?? '';
    const num = (key: string) => {
      const raw = sp.get(key);
      if (raw == null || raw === '') return undefined;
      const value = Number(raw);
      return Number.isFinite(value) ? value : Number.NaN;
    };
    const categoryId = num('category_id');
    const sellerId = num('seller_id');
    const minPrice = num('min_price');
    const maxPrice = num('max_price');
    const minRating = num('min_rating');
    const inStockRaw = sp.get('in_stock');
    const sort = sp.get('sort') ?? 'relevance';
    const bad = () =>
      HttpResponse.json(
        {
          data: null,
          paging: null,
          error_message: 'Bad Request',
          error_detail: '',
        },
        { status: 400 },
      );
    // The reason the mock mirrors backend validation is because landing tests must catch the same 400s the live API returns (bad numbers, inverted prices, unknown sort).
    if (
      q.length > 255 ||
      [categoryId, sellerId, minPrice, maxPrice, minRating].some(
        (v) => v != null && Number.isNaN(v),
      ) ||
      (minPrice != null && maxPrice != null && minPrice > maxPrice) ||
      (minRating != null && (minRating < 0 || minRating > 5)) ||
      (inStockRaw != null && inStockRaw !== 'true' && inStockRaw !== 'false') ||
      !['relevance', 'price_asc', 'price_desc', 'newest', 'rating'].includes(
        sort,
      )
    ) {
      return bad();
    }
    const price = mockProduct.price ?? 0;
    const inStock = mockProduct.variants.some((v) => v.stock > 0);
    let items = [mockProduct];
    if (q)
      items = items.filter((p) =>
        p.name.toLowerCase().includes(q.toLowerCase()),
      );
    if (categoryId != null)
      items = items.filter((item) => item.category_id === categoryId);
    if (sellerId != null)
      items = items.filter((item) => item.seller_id === sellerId);
    if (minPrice != null) items = items.filter(() => price >= minPrice);
    if (maxPrice != null) items = items.filter(() => price <= maxPrice);
    if (minRating != null)
      items = items.filter((p) => p.average_rating >= minRating);
    if (inStockRaw === 'true') items = items.filter(() => inStock);
    const facets = {
      categories: items.map((p) => ({
        category_id: p.category_id,
        count: 1,
      })),
      price_ranges: [
        { to: 100000, count: price < 100000 ? items.length : 0 },
        {
          from: 100000,
          to: 500000,
          count: price >= 100000 && price < 500000 ? items.length : 0,
        },
        {
          from: 500000,
          to: 1000000,
          count: price >= 500000 && price < 1000000 ? items.length : 0,
        },
        {
          from: 1000000,
          to: 5000000,
          count: price >= 1000000 && price < 5000000 ? items.length : 0,
        },
        { from: 5000000, count: price >= 5000000 ? items.length : 0 },
      ],
      ...(minRating != null ? { min_rating: minRating } : {}),
    };
    return envelope({
      items,
      total: items.length,
      limit: 24,
      offset: 0,
      facets,
    });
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
