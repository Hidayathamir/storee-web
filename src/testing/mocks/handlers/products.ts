import { HttpResponse, http } from 'msw';

import type { Product } from '@/types/api';

import { db } from '../db';

import { apiUrl, envelope, errorEnvelope, listEnvelope } from './shared';

// The reason the catalog reads the shared store is because e2e seeds create products through the API, so listing must return those created records instead of a fixed sample.
function withComputedPrice(product: Product): Product {
  const prices = (product.variants ?? [])
    .map((v) => v.price)
    .filter((p) => Number.isFinite(p));
  return {
    ...product,
    price: prices.length ? Math.min(...prices) : product.price,
  };
}

function minVariantPrice(product: Product): number {
  const prices = (product.variants ?? []).map((v) => v.price);
  return prices.length ? Math.min(...prices) : 0;
}

export const resetProducts = () => {
  // The reason reset only clears the seeded fixture slot is because product state now lives in the shared store, which seedStore reseeds on every reset.
  db.products.clear();
};

export const productHandlers = [
  http.get(apiUrl('/api/products'), ({ request }) => {
    const sellerId = new URL(request.url).searchParams.get('seller_id');
    const items = [...db.products.values()]
      .map(withComputedPrice)
      .filter((p) => !sellerId || p.seller_id === Number(sellerId));
    return listEnvelope(items);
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
    const limit = num('limit') ?? 24;
    const offset = num('offset') ?? 0;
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
    let items = [...db.products.values()].map(withComputedPrice);
    if (q) {
      const needle = q.toLowerCase();
      items = items.filter((p) => p.name.toLowerCase().includes(needle));
    }
    if (categoryId != null)
      items = items.filter((item) => item.category_id === categoryId);
    if (sellerId != null)
      items = items.filter((item) => item.seller_id === sellerId);
    if (minPrice != null)
      items = items.filter((p) => minVariantPrice(p) >= minPrice);
    if (maxPrice != null)
      items = items.filter((p) => minVariantPrice(p) <= maxPrice);
    if (minRating != null)
      items = items.filter((p) => (p.average_rating ?? 0) >= minRating);
    if (inStockRaw === 'true')
      items = items.filter((p) => (p.variants ?? []).some((v) => v.stock > 0));
    const byNewest = (a: Product, b: Product) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime() ||
      b.id - a.id;
    const sorted = [...items];
    if (sort === 'price_asc')
      sorted.sort((a, b) => minVariantPrice(a) - minVariantPrice(b));
    else if (sort === 'price_desc')
      sorted.sort((a, b) => minVariantPrice(b) - minVariantPrice(a));
    else if (sort === 'rating')
      sorted.sort(
        (a, b) =>
          (b.average_rating ?? 0) - (a.average_rating ?? 0) || byNewest(a, b),
      );
    else sorted.sort(byNewest);
    const total = sorted.length;
    const page = sorted.slice(offset, offset + limit);
    const categoryCounts = new Map<number, number>();
    for (const p of items)
      categoryCounts.set(
        p.category_id,
        (categoryCounts.get(p.category_id) ?? 0) + 1,
      );
    const band = (from?: number, to?: number) =>
      items.filter((p) => {
        const price = minVariantPrice(p);
        return (from == null || price >= from) && (to == null || price < to);
      }).length;
    const facets = {
      categories: [...categoryCounts.entries()].map(([category_id, count]) => ({
        category_id,
        count,
      })),
      price_ranges: [
        { to: 100000, count: band(undefined, 100000) },
        { from: 100000, to: 500000, count: band(100000, 500000) },
        { from: 500000, to: 1000000, count: band(500000, 1000000) },
        { from: 1000000, to: 5000000, count: band(1000000, 5000000) },
        { from: 5000000, count: band(5000000) },
      ],
      ...(minRating != null ? { min_rating: minRating } : {}),
    };
    return envelope({
      items: page,
      total,
      limit,
      offset,
      has_more: offset + page.length < total,
      facets,
    });
  }),
  http.get(apiUrl('/api/products/:id'), ({ params }) => {
    const product = db.products.get(Number(params.id));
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
    return envelope(withComputedPrice(product));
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
  http.post(apiUrl('/api/products/:id/wishlist'), ({ params }) => {
    const productId = Number(params.id);
    const product = db.products.get(productId);
    return envelope({
      id: productId,
      user_id: 1,
      product_id: productId,
      product: product ? withComputedPrice(product) : null,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    });
  }),
  http.delete(apiUrl('/api/products/:id/wishlist'), () => envelope('removed')),
  http.delete(apiUrl('/api/products/:id'), ({ params }) => {
    const id = Number(params.id);
    db.products.delete(id);
    for (const [variantId, variant] of db.variants) {
      if (variant.product_id === id) db.variants.delete(variantId);
    }
    return envelope('deleted');
  }),
];

export { errorEnvelope };
