import { QueryClient, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import {
  createBrowserRouter,
  Outlet,
  RouteObject,
  ScrollRestoration,
} from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { MainErrorFallback } from '@/components/errors/main';
import { AdminRoute } from '@/components/layouts/admin-route';
import { paths } from '@/config/paths';
import { ProtectedRoute } from '@/lib/auth';

import {
  default as AppRoot,
  ErrorBoundary as AppRootErrorBoundary,
} from './routes/app/root';
import { withPageLoad } from './with-page-load';

const convert = (queryClient: QueryClient) => (m: any) => {
  const { clientLoader, clientAction, default: Component, ...rest } = m;
  return {
    ...rest,
    loader: clientLoader?.(queryClient),
    action: clientAction?.(queryClient),
    Component,
  };
};

// The reason the scroll position is reset is because a product otherwise opens in the middle, at the place where the list was.
const ScrollToTop = () => (
  <>
    <ScrollRestoration />
    <Outlet />
  </>
);

export const createAppRouter = (queryClient: QueryClient) =>
  createBrowserRouter(
    (
      [
        {
          element: <ScrollToTop />,
          children: [
            {
              path: paths.home.path,
              lazy: () => import('./routes/landing').then(convert(queryClient)),
              ErrorBoundary: MainErrorFallback,
            },
            {
              path: paths.products.path,
              lazy: () => import('./routes/landing').then(convert(queryClient)),
              ErrorBoundary: MainErrorFallback,
            },
            {
              path: paths.product.path,
              lazy: () =>
                import('./routes/product-detail').then(convert(queryClient)),
              ErrorBoundary: MainErrorFallback,
            },
            {
              path: paths.shop.path,
              lazy: () => import('./routes/shop').then(convert(queryClient)),
              ErrorBoundary: MainErrorFallback,
            },
            {
              path: paths.auth.register.path,
              lazy: () =>
                import('./routes/auth/register').then(convert(queryClient)),
            },
            {
              path: paths.auth.login.path,
              lazy: () =>
                import('./routes/auth/login').then(convert(queryClient)),
            },
            {
              path: paths.auth.verifyEmail.path,
              lazy: () =>
                import('./routes/auth/verify-email').then(convert(queryClient)),
            },
            {
              path: paths.auth.forgotPassword.path,
              lazy: () =>
                import('./routes/auth/forgot-password').then(
                  convert(queryClient),
                ),
            },
            {
              path: paths.auth.resetPassword.path,
              lazy: () =>
                import('./routes/auth/reset-password').then(
                  convert(queryClient),
                ),
            },
            {
              path: paths.app.root.path,
              element: (
                <ProtectedRoute>
                  <AppRoot />
                </ProtectedRoute>
              ),
              ErrorBoundary: AppRootErrorBoundary,
              children: [
                {
                  index: true,
                  lazy: () =>
                    import('./routes/app/account/home').then(
                      convert(queryClient),
                    ),
                },
                {
                  path: paths.app.cart.path,
                  lazy: () =>
                    import('./routes/app/store/cart').then(
                      convert(queryClient),
                    ),
                },
                {
                  path: paths.app.checkout.path,
                  lazy: () =>
                    import('./routes/app/store/checkout').then(
                      convert(queryClient),
                    ),
                },
                {
                  path: paths.app.orders.path,
                  lazy: () =>
                    import('./routes/app/store/orders').then(
                      convert(queryClient),
                    ),
                },
                {
                  path: paths.app.order.path,
                  lazy: () =>
                    import('./routes/app/store/order-detail').then(
                      convert(queryClient),
                    ),
                },
                {
                  path: paths.app.addresses.path,
                  lazy: () =>
                    import('./routes/app/account/addresses').then(
                      convert(queryClient),
                    ),
                },
                {
                  path: paths.app.wishlist.path,
                  lazy: () =>
                    import('./routes/app/account/wishlist').then(
                      convert(queryClient),
                    ),
                },
                {
                  path: paths.app.notifications.path,
                  lazy: () =>
                    import('./routes/app/account/notifications').then(
                      convert(queryClient),
                    ),
                },
                {
                  path: paths.app.chats.path,
                  lazy: () =>
                    import('./routes/app/account/chats').then(
                      convert(queryClient),
                    ),
                },
                {
                  path: paths.app.chat.path,
                  lazy: () =>
                    import('./routes/app/account/chat-thread').then(
                      convert(queryClient),
                    ),
                },
                {
                  path: paths.app.sellerProducts.path,
                  lazy: () =>
                    import('./routes/app/seller/products').then(
                      convert(queryClient),
                    ),
                },
                {
                  path: paths.app.sellerDashboard.path,
                  lazy: () =>
                    import('./routes/app/seller/dashboard').then(
                      convert(queryClient),
                    ),
                },
                {
                  path: paths.app.sellerOrders.path,
                  lazy: () =>
                    import('./routes/app/seller/orders').then(
                      convert(queryClient),
                    ),
                },
                {
                  element: <AdminRoute />,
                  children: [
                    {
                      path: paths.app.adminOrders.path,
                      lazy: () =>
                        import('./routes/app/admin/orders').then(
                          convert(queryClient),
                        ),
                    },
                    {
                      path: paths.app.adminProductReports.path,
                      lazy: () =>
                        import('./routes/app/admin/product-reports').then(
                          convert(queryClient),
                        ),
                    },
                    {
                      path: paths.app.adminChatReports.path,
                      lazy: () =>
                        import('./routes/app/admin/chat-reports').then(
                          convert(queryClient),
                        ),
                    },
                    {
                      path: paths.app.adminBannedUsers.path,
                      lazy: () =>
                        import('./routes/app/admin/banned-users').then(
                          convert(queryClient),
                        ),
                    },
                    {
                      path: paths.app.adminChatReport.path,
                      lazy: () =>
                        import('./routes/app/admin/chat-report').then(
                          convert(queryClient),
                        ),
                    },
                    {
                      path: paths.app.sellerCategories.path,
                      lazy: () =>
                        import('./routes/app/seller/categories').then(
                          convert(queryClient),
                        ),
                    },
                  ],
                },
                {
                  path: paths.app.sellerPayouts.path,
                  lazy: () =>
                    import('./routes/app/seller/payouts').then(
                      convert(queryClient),
                    ),
                },
                {
                  path: paths.app.sellerReviews.path,
                  lazy: () =>
                    import('./routes/app/seller/reviews').then(
                      convert(queryClient),
                    ),
                },
                {
                  path: paths.app.sellerBundleDeals.path,
                  lazy: () =>
                    import('./routes/app/seller/bundle-deals').then(
                      convert(queryClient),
                    ),
                },
                {
                  path: paths.app.sellerFlashSales.path,
                  lazy: () =>
                    import('./routes/app/seller/flash-sales').then(
                      convert(queryClient),
                    ),
                },
                {
                  path: paths.app.sellerVouchers.path,
                  lazy: () =>
                    import('./routes/app/seller/vouchers').then(
                      convert(queryClient),
                    ),
                },
                {
                  path: paths.app.profile.path,
                  lazy: () =>
                    import('./routes/app/account/profile').then(
                      convert(queryClient),
                    ),
                },
              ],
            },
            {
              path: '*',
              lazy: () =>
                import('./routes/not-found').then(convert(queryClient)),
            },
          ],
        },
      ] as RouteObject[]
    ).map(withPageLoad),
  );

export const AppRouter = () => {
  const queryClient = useQueryClient();

  const router = useMemo(() => createAppRouter(queryClient), [queryClient]);

  return <RouterProvider router={router} />;
};
