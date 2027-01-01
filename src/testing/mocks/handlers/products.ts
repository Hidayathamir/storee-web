import { HttpResponse, http } from 'msw';

import type { Product, ProductReview } from '@/types/api';

import { db, findUserByRequest, nextId, type StoredReview } from '../db';

import { emitNotification } from './cart-orders';
import { apiUrl, envelope, errorEnvelope, listEnvelope } from './shared';

// The reason the catalog reads the shared store is because e2e seeds create products through the API, so listing must return those created records instead of a fixed sample.
// The reason active flash prices are stamped onto variants here is because product detail and search must show the flash price while its window is open, so the stamp reads the store's flash sales at read time.
function withComputedPrice(product: Product): Product {
  const prices = (product.variants ?? [])
    .map((v) => v.price)
    .filter((p) => Number.isFinite(p));
  const now = Date.now();
  const activeByVariant = new Map<
    number,
    { price: number; stock: number; ends_at: string }
  >();
  for (const sale of db.flashSales.values()) {
    const starts = new Date(sale.starts_at).getTime();
    const ends = new Date(sale.ends_at).getTime();
    if (now < starts || now > ends) continue;
    for (const entry of sale.variants) {
      activeByVariant.set(entry.variant_id, {
        price: entry.flash_price,
        stock: entry.flash_stock,
        ends_at: sale.ends_at,
      });
    }
  }
  const variants = (product.variants ?? []).map((variant) => {
    const flash = activeByVariant.get(variant.id);
    return flash
      ? {
          ...variant,
          flash_sale_price: flash.price,
          flash_available: flash.stock,
          flash_ends_at: flash.ends_at,
        }
      : variant;
  });
  return {
    ...product,
    sold_count: soldCount(product.id),
    variants,
    price: prices.length ? Math.min(...prices) : product.price,
  };
}

function soldCount(productId: number): number {
  return [...db.orders.values()]
    .filter((order) => order.status === 'completed')
    .flatMap((order) => order.items)
    .filter((item) => item.product_id === productId)
    .reduce((sum, item) => sum + item.quantity, 0);
}

// The reason product rating fields are recomputed from stored reviews is because listing sort and detail summary must reflect reviews created during the test, so they cannot stay at the seeded zeros.
function refreshProductRating(productId: number): void {
  const product = db.products.get(productId);
  if (!product) return;
  const items = [...db.reviews.values()].filter(
    (r) => r.product_id === productId,
  );
  product.review_count = items.length;
  product.average_rating = items.length
    ? Math.round(
        (items.reduce((sum, r) => sum + r.rating, 0) / items.length) * 10,
      ) / 10
    : 0;
}

const toReview = (review: StoredReview): ProductReview => {
  const author = db.users.get(review.user_id);
  return {
    photos: [],
    seller_reply: '',
    seller_replied_at: null,
    ...review,
    author: {
      name: author?.name ?? '',
      avatar_url: author?.avatar_url ?? '',
    },
  };
};

const hasReceived = (userId: number, productId: number) =>
  [...db.orders.values()].some(
    (order) =>
      order.user_id === userId &&
      order.status === 'completed' &&
      order.items.some((item) => item.product_id === productId),
  );

const findReview = (params: Record<string, unknown>) => {
  const review = db.reviews.get(Number(params.reviewId));
  return review?.product_id === Number(params.id) ? review : undefined;
};

function minVariantPrice(product: Product): number {
  const prices = (product.variants ?? []).map((v) => v.price);
  return prices.length ? Math.min(...prices) : 0;
}

export const resetProducts = () => {
  // The reason reset only clears the seeded fixture slot is because product state now lives in the shared store, which seedStore reseeds on every reset.
  db.products.clear();
};

// The reason drafts need the seller filter is because the backend shows them only in the caller's own shop.
const showsDrafts = (request: Request, sellerId: string | null) => {
  const user = findUserByRequest(request);
  return !!sellerId && (user?.is_admin || user?.id === Number(sellerId));
};

export const productHandlers = [
  http.get(apiUrl('/api/products'), ({ request }) => {
    const params = new URL(request.url).searchParams;
    const sellerId = params.get('seller_id');
    const isOnSale = params.get('on_sale') === 'true';
    const items = [...db.products.values()]
      .map(withComputedPrice)
      .filter(
        (p) => !isOnSale || p.variants.some((v) => v.flash_sale_price != null),
      )
      .filter((p) => !sellerId || p.seller_id === Number(sellerId))
      .filter((p) => p.status === 'active' || showsDrafts(request, sellerId));
    return listEnvelope(items);
  }),
  http.get(apiUrl('/api/products/_recommended'), ({ request }) => {
    const productId = Number(
      new URL(request.url).searchParams.get('product_id'),
    );
    const base = db.products.get(productId);
    const userId = findUserByRequest(request)?.id;
    const items = [...db.products.values()]
      .filter(
        (product) =>
          product.status === 'active' &&
          product.id !== productId &&
          product.variants.some((variant) => variant.stock > 0) &&
          (base
            ? product.category_id === base.category_id
            : product.seller_id !== userId),
      )
      .sort((a, b) => soldCount(b.id) - soldCount(a.id) || b.id - a.id)
      .slice(0, 12);
    return envelope({ items: items.map(withComputedPrice) });
  }),
  http.get(apiUrl('/api/products/_viewed'), ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const items = (db.views.get(user.id) ?? [])
      .map((id) => db.products.get(id))
      .filter((product) => product?.status === 'active') as Product[];
    return envelope({ items: items.slice(0, 12).map(withComputedPrice) });
  }),
  http.post(apiUrl('/api/products/:id/views'), ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const id = Number(params.id);
    if (!db.products.has(id)) return errorEnvelope('product not found', 404);
    const older = (db.views.get(user.id) ?? []).filter((seen) => seen !== id);
    db.views.set(user.id, [id, ...older].slice(0, 50));
    return envelope('ok');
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
      ![
        'relevance',
        'price_asc',
        'price_desc',
        'newest',
        'rating',
        'best_selling',
      ].includes(sort)
    ) {
      return bad();
    }
    let items = [...db.products.values()]
      .map(withComputedPrice)
      .filter(
        (p) =>
          p.status === 'active' || showsDrafts(request, sp.get('seller_id')),
      );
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
    else if (sort === 'best_selling')
      sorted.sort((a, b) => soldCount(b.id) - soldCount(a.id));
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
  http.get(apiUrl('/api/products/_reviews'), ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const unanswered =
      new URL(request.url).searchParams.get('unanswered') === 'true';
    const items = [...db.reviews.values()]
      .filter(
        (review) =>
          db.products.get(review.product_id)?.seller_id === user.id &&
          !(unanswered && review.seller_reply),
      )
      .sort((a, b) => b.id - a.id)
      .map((review) => ({
        ...toReview(review),
        product_name: db.products.get(review.product_id)?.name,
      }));
    return listEnvelope(items);
  }),
  http.get(apiUrl('/api/products/:id'), ({ request, params }) => {
    const product = db.products.get(Number(params.id));
    const isHidden =
      ['banned', 'removed'].includes(product?.status ?? '') &&
      !showsDrafts(request, String(product?.seller_id));
    if (!product || isHidden) {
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
  // The reason review creates check a completed order first is because the live backend only allows buyers who received the product to review it, so pending-order reviews must 403 and duplicates must 409.
  http.post(
    apiUrl('/api/products/:id/reviews'),
    async ({ request, params }) => {
      const user = findUserByRequest(request);
      if (!user) return errorEnvelope('unauthorized', 401);
      const productId = Number(params.id);
      const body = (await request.json().catch(() => ({}))) as {
        rating?: number;
        review_text?: string;
      };
      const rating = Number(body.rating);
      if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
        return errorEnvelope('rating must be between 1 and 5', 400);
      }
      if (!hasReceived(user.id, productId))
        return errorEnvelope(
          'only buyers who received the order can review',
          403,
        );
      const duplicate = [...db.reviews.values()].some(
        (review) =>
          review.product_id === productId && review.user_id === user.id,
      );
      if (duplicate) return errorEnvelope('review already exists', 409);
      const now = new Date().toISOString();
      const review = {
        id: nextId('reviews'),
        product_id: productId,
        user_id: user.id,
        rating,
        review_text: String(body.review_text ?? ''),
        created_at: now,
        updated_at: now,
      };
      db.reviews.set(review.id, review);
      refreshProductRating(productId);
      const product = db.products.get(productId);
      if (product?.seller_id)
        emitNotification({
          user_id: product.seller_id,
          type: 'review_received',
          title: 'New review',
          message: `A buyer gave ${product.name} ${rating} of 5 stars.`,
          product_id: productId,
        });
      return envelope(toReview(review));
    },
  ),
  http.get(apiUrl('/api/products/:id/reviews'), ({ request, params }) => {
    const productId = Number(params.id);
    const query = new URL(request.url).searchParams;
    const rating = Number(query.get('rating'));
    const withPhotos = query.get('with_photos') === 'true';
    const items = [...db.reviews.values()]
      .filter((review) => review.product_id === productId)
      .filter((review) => !rating || review.rating === rating)
      .filter((review) => !withPhotos || !!review.photos?.length)
      .sort((a, b) => b.id - a.id);
    return listEnvelope(items.map(toReview));
  }),
  http.get(apiUrl('/api/products/:id/reviews/summary'), ({ params }) => {
    const productId = Number(params.id);
    const items = [...db.reviews.values()].filter(
      (review) => review.product_id === productId,
    );
    const average =
      items.length > 0
        ? Math.round(
            (items.reduce((sum, r) => sum + r.rating, 0) / items.length) * 10,
          ) / 10
        : 0;
    return envelope({
      product_id: productId,
      average_rating: average,
      review_count: items.length,
      rating_counts: Object.fromEntries(
        [1, 2, 3, 4, 5].map((rating) => [
          rating,
          items.filter((review) => review.rating === rating).length,
        ]),
      ),
      photo_review_count: items.filter((review) => review.photos?.length)
        .length,
    });
  }),
  http.put(
    apiUrl('/api/products/:id/reviews/:reviewId'),
    async ({ request, params }) => {
      const user = findUserByRequest(request);
      if (!user) return errorEnvelope('unauthorized', 401);
      const review = db.reviews.get(Number(params.reviewId));
      if (
        !review ||
        review.product_id !== Number(params.id) ||
        review.user_id !== user.id
      ) {
        return errorEnvelope('review not found', 404);
      }
      const body = (await request.json().catch(() => ({}))) as {
        rating?: number;
        review_text?: string;
      };
      if (body.rating !== undefined) {
        const rating = Number(body.rating);
        if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
          return errorEnvelope('rating must be between 1 and 5', 400);
        }
        review.rating = rating;
      }
      if (body.review_text !== undefined)
        review.review_text = String(body.review_text);
      review.updated_at = new Date().toISOString();
      refreshProductRating(review.product_id);
      return envelope(toReview(review));
    },
  ),
  http.delete(
    apiUrl('/api/products/:id/reviews/:reviewId'),
    ({ request, params }) => {
      const user = findUserByRequest(request);
      if (!user) return errorEnvelope('unauthorized', 401);
      const review = db.reviews.get(Number(params.reviewId));
      if (
        !review ||
        review.product_id !== Number(params.id) ||
        (review.user_id !== user.id && !user.is_admin)
      ) {
        return errorEnvelope('review not found', 404);
      }
      db.reviews.delete(review.id);
      refreshProductRating(review.product_id);
      return envelope('removed');
    },
  ),
  http.get(apiUrl('/api/products/:id/reviews/_mine'), ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const productId = Number(params.id);
    const review = [...db.reviews.values()].find(
      (r) => r.product_id === productId && r.user_id === user.id,
    );
    return envelope({
      review: review ? toReview(review) : null,
      can_review: !review && hasReceived(user.id, productId),
    });
  }),
  http.post(
    apiUrl('/api/products/:id/reviews/:reviewId/photos'),
    async ({ request, params }) => {
      const user = findUserByRequest(request);
      if (!user) return errorEnvelope('unauthorized', 401);
      const review = findReview(params);
      if (review?.user_id !== user.id)
        return errorEnvelope('review not found', 404);
      const photos = review.photos ?? [];
      if (photos.length >= 5)
        return errorEnvelope('a review can have 5 photos', 409);
      const file = (await request.formData()).get('file');
      if (!file || typeof file === 'string')
        return errorEnvelope('invalid photo', 400);
      const bytes = new Uint8Array(await file.arrayBuffer());
      const text = Array.from(bytes, (b) => String.fromCharCode(b)).join('');
      review.photos = [
        ...photos,
        {
          id: nextId('review-photos'),
          url: `data:image/jpeg;base64,${btoa(text)}`,
        },
      ];
      return envelope(toReview(review));
    },
  ),
  http.delete(
    apiUrl('/api/products/:id/reviews/:reviewId/photos/:photoId'),
    ({ request, params }) => {
      const user = findUserByRequest(request);
      if (!user) return errorEnvelope('unauthorized', 401);
      const review = findReview(params);
      const id = Number(params.photoId);
      if (
        review?.user_id !== user.id ||
        !review.photos?.some((photo) => photo.id === id)
      )
        return errorEnvelope('photo not found', 404);
      review.photos = review.photos.filter((photo) => photo.id !== id);
      return envelope(toReview(review));
    },
  ),
  http.put(
    apiUrl('/api/products/:id/reviews/:reviewId/reply'),
    async ({ request, params }) => {
      const user = findUserByRequest(request);
      if (!user) return errorEnvelope('unauthorized', 401);
      const text = ((await request.json()) as { text: string }).text.trim();
      if (!text || text.length > 2000)
        return errorEnvelope('invalid text', 400);
      if (db.products.get(Number(params.id))?.seller_id !== user.id)
        return errorEnvelope('only the owning seller may do this', 403);
      const review = findReview(params);
      if (!review) return errorEnvelope('review not found', 404);
      if (!review.seller_replied_at)
        emitNotification({
          user_id: review.user_id,
          type: 'review_replied',
          title: 'Reply to your review',
          message: `The seller of ${db.products.get(review.product_id)!.name} answered your review.`,
          product_id: review.product_id,
        });
      review.seller_reply = text;
      review.seller_replied_at = new Date().toISOString();
      return envelope(toReview(review));
    },
  ),
  // The reason wishlist rows are stored per user is because the wishlist page lists only the caller's toggled products, so status and list must read the caller's rows instead of a fixed sample.
  http.get(
    apiUrl('/api/products/:id/wishlist/status'),
    ({ request, params }) => {
      const user = findUserByRequest(request);
      const productId = Number(params.id);
      const row = user
        ? [...db.wishlist.values()].find(
            (item) => item.user_id === user.id && item.product_id === productId,
          )
        : undefined;
      return envelope({ wishlisted: Boolean(row), id: row?.id ?? 0 });
    },
  ),
  http.post(apiUrl('/api/products/:id/wishlist'), ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const productId = Number(params.id);
    const product = db.products.get(productId);
    if (!product) return errorEnvelope('product not found', 404);
    const existing = [...db.wishlist.values()].find(
      (item) => item.user_id === user.id && item.product_id === productId,
    );
    if (existing) {
      existing.product = withComputedPrice(product);
      return envelope(existing);
    }
    const now = new Date().toISOString();
    const item = {
      id: nextId('wishlist'),
      user_id: user.id,
      product_id: productId,
      product: withComputedPrice(product),
      created_at: now,
      updated_at: now,
    };
    db.wishlist.set(item.id, item);
    return envelope(item);
  }),
  http.delete(apiUrl('/api/products/:id/wishlist'), ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const productId = Number(params.id);
    const row = [...db.wishlist.values()].find(
      (item) => item.user_id === user.id && item.product_id === productId,
    );
    if (row) db.wishlist.delete(row.id);
    return envelope('removed');
  }),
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
