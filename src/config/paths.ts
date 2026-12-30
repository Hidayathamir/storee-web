export const paths = {
  home: {
    path: '/',
    getHref: () => '/',
  },

  auth: {
    register: {
      path: '/auth/register',
      getHref: (redirectTo?: string | null | undefined) =>
        `/auth/register${redirectTo ? `?redirectTo=${encodeURIComponent(redirectTo)}` : ''}`,
    },
    login: {
      path: '/auth/login',
      getHref: (redirectTo?: string | null | undefined) =>
        `/auth/login${redirectTo ? `?redirectTo=${encodeURIComponent(redirectTo)}` : ''}`,
    },
    verifyEmail: {
      path: '/auth/verify-email',
      getHref: () => '/auth/verify-email',
    },
    forgotPassword: {
      path: '/auth/forgot-password',
      getHref: () => '/auth/forgot-password',
    },
    resetPassword: {
      path: '/auth/reset-password',
      getHref: () => '/auth/reset-password',
    },
  },

  products: {
    path: '/products',
    getHref: (params?: {
      q?: string;
      category_id?: string;
      seller_id?: string;
      min_price?: string;
      max_price?: string;
      min_rating?: string;
      in_stock?: string;
      sort?: string;
    }) => {
      const qs = new URLSearchParams();
      if (params?.q) qs.set('q', params.q);
      if (params?.category_id) qs.set('category_id', params.category_id);
      if (params?.seller_id) qs.set('seller_id', params.seller_id);
      if (params?.min_price) qs.set('min_price', params.min_price);
      if (params?.max_price) qs.set('max_price', params.max_price);
      if (params?.min_rating) qs.set('min_rating', params.min_rating);
      if (params?.in_stock) qs.set('in_stock', params.in_stock);
      if (params?.sort) qs.set('sort', params.sort);
      const s = qs.toString();
      return `/products${s ? `?${s}` : ''}`;
    },
  },
  product: {
    path: '/products/:productId',
    getHref: (id: string | number) => `/products/${id}`,
  },

  shop: {
    path: '/shops/:sellerId',
    getHref: (sellerId: string | number) => `/shops/${sellerId}`,
  },

  app: {
    root: {
      path: '/app',
      getHref: () => '/app',
    },
    dashboard: {
      path: '',
      getHref: () => '/app',
    },
    cart: {
      path: 'cart',
      getHref: () => '/app/cart',
    },
    checkout: {
      path: 'checkout',
      getHref: (itemIds?: number[]) =>
        `/app/checkout${itemIds ? `?items=${itemIds.join(',')}` : ''}`,
    },
    orders: {
      path: 'orders',
      getHref: (status?: string) =>
        status ? `/app/orders?status=${status}` : '/app/orders',
    },
    order: {
      path: 'orders/:orderId',
      getHref: (id: string | number) => `/app/orders/${id}`,
    },
    addresses: {
      path: 'addresses',
      getHref: () => '/app/addresses',
    },
    wishlist: {
      path: 'wishlist',
      getHref: () => '/app/wishlist',
    },
    notifications: {
      path: 'notifications',
      getHref: () => '/app/notifications',
    },
    chats: {
      path: 'chats',
      getHref: () => '/app/chats',
    },
    chat: {
      path: 'chats/:userId',
      getHref: (userId: string | number, productId?: number) =>
        `/app/chats/${userId}${productId ? `?product=${productId}` : ''}`,
    },
    profile: {
      path: 'profile',
      getHref: () => '/app/profile',
    },
    sellerDashboard: {
      path: 'seller',
      getHref: () => '/app/seller',
    },
    sellerOrders: {
      path: 'seller/orders',
      getHref: (status?: string) =>
        `/app/seller/orders${status ? `?status=${status}` : ''}`,
    },
    sellerProducts: {
      path: 'seller/products',
      getHref: () => '/app/seller/products',
    },
    sellerPayouts: {
      path: 'seller/payouts',
      getHref: () => '/app/seller/payouts',
    },
    sellerReviews: {
      path: 'seller/reviews',
      getHref: () => '/app/seller/reviews',
    },
    adminOrders: {
      path: 'admin/orders',
      getHref: () => '/app/admin/orders',
    },
    adminProductReports: {
      path: 'admin/product-reports',
      getHref: () => '/app/admin/product-reports',
    },
    adminChatReports: {
      path: 'admin/chat-reports',
      getHref: () => '/app/admin/chat-reports',
    },
    adminBannedUsers: {
      path: 'admin/banned-users',
      getHref: () => '/app/admin/banned-users',
    },
    adminChatReport: {
      path: 'admin/chat-reports/:reportId',
      getHref: (reportId: string | number) =>
        `/app/admin/chat-reports/${reportId}`,
    },
    sellerCategories: {
      path: 'seller/categories',
      getHref: () => '/app/seller/categories',
    },
    sellerBundleDeals: {
      path: 'seller/bundle-deals',
      getHref: () => '/app/seller/bundle-deals',
    },
    sellerFlashSales: {
      path: 'seller/flash-sales',
      getHref: () => '/app/seller/flash-sales',
    },
    sellerVouchers: {
      path: 'seller/vouchers',
      getHref: () => '/app/seller/vouchers',
    },
  },
} as const;
