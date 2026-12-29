import { http, HttpResponse } from 'msw';

import { db, findUserByRequest, nextId } from '../db';

import { markShipped } from './cart-orders';
import {
  apiUrl,
  envelope,
  errorEnvelope,
  listEnvelope,
  mockProduct,
  mockUser,
} from './shared';

const publicUser = (userId: number) => {
  const { id, username, name, avatar_url, bio, created_at, updated_at } =
    db.users.get(userId)!;
  return { id, username, name, avatar_url, bio, created_at, updated_at };
};

const mockCategory: {
  id: number;
  name: string;
  slug: string;
  parent_id: number | null;
  children: never[];
  created_at: string;
  updated_at: string;
} = {
  id: 1,
  name: 'Elektronik',
  slug: 'elektronik',
  parent_id: null,
  children: [],
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};
export const resetSellerCategories = () => {
  db.categories.clear();
  db.categories.set(mockCategory.id, { ...mockCategory });
};

export const sellerHandlers = [
  // The reason category counts are computed from stored products is because the landing filter badges must reflect seeded products, so counts cannot be static.
  http.get(apiUrl('/api/categories'), () =>
    envelope(
      [...db.categories.values()].map((category) => ({
        ...category,
        count: [...db.products.values()].filter(
          (prod) => prod.category_id === category.id,
        ).length,
      })),
    ),
  ),
  // The reason created products are stored with the caller's id is because listing and detail must show the seeded product under its creator, matching the live backend ownership.
  http.post(apiUrl('/api/products'), async ({ request }) => {
    const user = findUserByRequest(request);
    const body = (await request.json()) as Record<string, unknown>;
    const now = new Date().toISOString();
    const product = {
      ...mockProduct,
      weight_grams: 1000,
      ...body,
      id: nextId('products'),
      seller_id: user?.id ?? mockUser.id,
      seller: user
        ? {
            id: user.id,
            username: user.username,
            name: user.name,
            avatar_url: user.avatar_url,
          }
        : mockProduct.seller,
      price: null,
      average_rating: 0,
      review_count: 0,
      sold_count: 0,
      images: (body.images as string[]) ?? [],
      variants: [] as never[],
      created_at: now,
      updated_at: now,
    };
    // The reason creating a product flips is_seller is because the live backend marks product owners as sellers, so the seller nav group appears for e2e sellers right after seeding.
    if (user) user.is_seller = true;
    db.products.set(product.id, product);
    return envelope(product);
  }),
  http.put(apiUrl('/api/products/:id'), async ({ request, params }) => {
    const body = (await request.json()) as Record<string, unknown>;
    const existing = db.products.get(Number(params.id));
    if (!existing)
      return envelope({ ...mockProduct, ...body, id: Number(params.id) });
    const updated = {
      ...existing,
      ...body,
      id: existing.id,
      // The reason a removed product keeps its status is because only an admin may put it back for sale.
      status:
        existing.status === 'removed'
          ? 'removed'
          : String(body.status ?? existing.status),
      variants: existing.variants,
      updated_at: new Date().toISOString(),
    };
    db.products.set(updated.id, updated);
    return envelope(updated);
  }),
  http.delete(apiUrl('/api/products/:id'), ({ params }) => {
    const id = Number(params.id);
    db.products.delete(id);
    for (const [variantId, variant] of db.variants) {
      if (variant.product_id === id) db.variants.delete(variantId);
    }
    return envelope('deleted');
  }),
  http.post(
    apiUrl('/api/products/:id/variants'),
    async ({ request, params }) => {
      const body = (await request.json()) as Record<string, unknown>;
      const productId = Number(params.id);
      const now = new Date().toISOString();
      const variant = {
        id: nextId('variants'),
        product_id: productId,
        sku: String(body.sku ?? ''),
        price: Number(body.price ?? 0),
        flash_sale_price: null,
        flash_available: 0,
        stock: Number(body.stock ?? 0),
        options: (body.options as never[]) ?? [],
        created_at: now,
        updated_at: now,
      };
      db.variants.set(variant.id, variant);
      const product = db.products.get(productId);
      if (product) {
        product.variants = [...db.variants.values()].filter(
          (v) => v.product_id === productId,
        );
        product.updated_at = now;
      }
      return envelope(variant);
    },
  ),
  http.get(apiUrl('/api/products/:id/variants'), ({ params }) =>
    listEnvelope(
      [...db.variants.values()].filter(
        (v) => v.product_id === Number(params.id),
      ),
    ),
  ),
  http.put(apiUrl('/api/variants/:id'), async ({ request, params }) => {
    const body = (await request.json()) as Record<string, unknown>;
    const existing = db.variants.get(Number(params.id));
    if (!existing)
      return envelope({
        ...mockProduct.variants[0],
        ...body,
        id: Number(params.id),
      });
    const { expected_stock: expectedStock, ...changes } = body;
    if (body.stock !== undefined && expectedStock === undefined)
      return HttpResponse.json(
        { data: null, error_message: 'expected_stock is required' },
        { status: 400 },
      );
    if (body.stock !== undefined && expectedStock !== existing.stock)
      return HttpResponse.json(
        { data: null, error_message: 'stock changed' },
        { status: 409 },
      );
    const updated = {
      ...existing,
      ...changes,
      id: existing.id,
      product_id: existing.product_id,
      updated_at: new Date().toISOString(),
    };
    db.variants.set(updated.id, updated);
    const product = db.products.get(existing.product_id);
    if (product) {
      product.variants = [...db.variants.values()].filter(
        (v) => v.product_id === existing.product_id,
      );
    }
    return envelope(updated);
  }),
  http.delete(apiUrl('/api/variants/:id'), ({ params }) => {
    const id = Number(params.id);
    const existing = db.variants.get(id);
    db.variants.delete(id);
    if (existing) {
      const product = db.products.get(existing.product_id);
      if (product) {
        product.variants = [...db.variants.values()].filter(
          (v) => v.product_id === existing.product_id,
        );
      }
    }
    return envelope('deleted');
  }),
  // The reason uploads append to the stored product is because the seller card re-renders from the product list after upload, so the image must exist on the stored record to appear.
  http.post(apiUrl('/api/products/:id/images'), ({ params }) => {
    const product = db.products.get(Number(params.id));
    if (!product) return errorEnvelope('product not found', 404);
    product.images = [
      ...(product.images ?? []),
      'http://localhost:23001/image/x.png',
    ];
    product.updated_at = new Date().toISOString();
    return envelope(product);
  }),
  http.delete(apiUrl('/api/products/:id/images'), ({ request, params }) => {
    const url = new URL(request.url);
    const imageUrl = url.searchParams.get('image_url') ?? '';
    return envelope({
      ...mockProduct,
      id: Number(params.id),
      images: mockProduct.images.filter((s) => s !== imageUrl),
    });
  }),
  http.post(apiUrl('/api/products/_reindex'), () => envelope({ indexed: 1 })),

  http.post(apiUrl('/api/categories'), async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    const now = new Date().toISOString();
    const category = {
      id: nextId('categories'),
      name: String(body.name ?? ''),
      slug: String(body.slug ?? ''),
      parent_id: (body.parent_id as number) ?? null,
      children: [],
      created_at: now,
      updated_at: now,
    };
    db.categories.set(category.id, category);
    return envelope(category);
  }),
  http.put(apiUrl('/api/categories/:id'), async ({ request, params }) => {
    const body = (await request.json()) as Record<string, unknown>;
    const existing = db.categories.get(Number(params.id));
    if (!existing) return envelope({ ...mockCategory, id: Number(params.id) });
    const category = {
      ...existing,
      name: body.name === undefined ? existing.name : String(body.name),
      slug: body.slug === undefined ? existing.slug : String(body.slug),
      parent_id:
        body.parent_id === undefined
          ? existing.parent_id
          : body.parent_id === null
            ? null
            : Number(body.parent_id),
      updated_at: new Date().toISOString(),
    };
    db.categories.set(category.id, category);
    return envelope(category);
  }),
  http.delete(apiUrl('/api/categories/:id'), ({ params }) => {
    db.categories.delete(Number(params.id));
    return envelope('deleted');
  }),

  http.post(
    apiUrl('/api/orders/:id/shipments'),
    async ({ request, params }) => {
      const body = (await request.json()) as Record<string, unknown>;
      markShipped();
      return envelope({
        id: 1,
        order_id: Number(params.id),
        courier: body.courier,
        service: body.service ?? '',
        tracking_number: body.tracking_number,
        status: 'shipped',
        shipped_at: '2026-01-01T00:00:00Z',
        delivered_at: null,
        events: [],
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      });
    },
  ),

  http.get(apiUrl('/api/users/:id/shop'), ({ params }) => {
    const user = db.users.get(Number(params.id));
    if (!user) return errorEnvelope('not found', 404);
    const { id, username, name, avatar_url, bio, created_at } = user;
    if (user.banned_at)
      return envelope({
        id,
        username,
        name,
        avatar_url: '',
        banned: true,
        bio: '',
        joined_at: null,
        product_count: 0,
        follower_count: 0,
        review_count: 0,
        sold_count: 0,
        average_rating: 0,
      });
    const products = [...db.products.values()].filter(
      (product) => product.seller_id === id,
    );
    const ratings = [...db.reviews.values()]
      .filter((r) => products.some((product) => product.id === r.product_id))
      .map((r) => r.rating);
    return envelope({
      id,
      username,
      name,
      avatar_url,
      bio,
      joined_at: created_at,
      product_count: products.filter((p) => p.status === 'active').length,
      follower_count: [...db.follows.values()].filter((f) => f.shop === id)
        .length,
      review_count: ratings.length,
      average_rating: ratings.length
        ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
        : 0,
    });
  }),
  http.post(apiUrl('/api/users/:id/follow'), ({ request, params }) => {
    const user = findUserByRequest(request);
    const shop = Number(params.id);
    if (!user) return errorEnvelope('unauthorized', 401);
    if (user.id === shop) return errorEnvelope('cannot follow yourself', 400);
    db.follows.set(`${user.id}-${shop}`, { follower: user.id, shop });
    return envelope({ id: 1, follower_id: user.id, following_id: shop });
  }),
  http.delete(apiUrl('/api/users/:id/follow'), ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    db.follows.delete(`${user.id}-${params.id}`);
    return envelope(true);
  }),
  http.get(apiUrl('/api/users/:id/follow/status'), ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    return envelope({ following: db.follows.has(`${user.id}-${params.id}`) });
  }),
  http.get(apiUrl('/api/users/:id/followers'), ({ params }) =>
    listEnvelope(
      [...db.follows.values()]
        .filter((f) => f.shop === Number(params.id))
        .map((f) => publicUser(f.follower)),
    ),
  ),
  http.get(apiUrl('/api/users/:id/following'), ({ params }) =>
    listEnvelope(
      [...db.follows.values()]
        .filter((f) => f.follower === Number(params.id))
        .map((f) => publicUser(f.shop)),
    ),
  ),
];
