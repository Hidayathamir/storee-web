import { useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  BarChart3,
  Bell,
  CircleUser,
  ClipboardList,
  Flag,
  Gift,
  Heart,
  Home,
  MapPin,
  Menu,
  MessageCircle,
  Package,
  Star,
  Store,
  Tags,
  Ticket,
  User2,
  Wallet,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, useNavigate, useNavigation } from 'react-router';

import { Button } from '@/components/ui/button';
import { Drawer, DrawerContent, DrawerTrigger } from '@/components/ui/drawer';
import { paths } from '@/config/paths';
import { useUnreadChats } from '@/features/chat/api/chats'; // eslint-disable-line import/no-restricted-paths
import { useUnreadCount } from '@/features/notifications/api/notifications'; // eslint-disable-line import/no-restricted-paths
import { useLogout, useUser } from '@/lib/auth';
import { useLiveSignal } from '@/lib/live-signal';
import { cn } from '@/utils/cn';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown';

import { StoreHeader } from './store-header';

type SideNavigationItem = {
  name: string;
  to: string;
  icon: React.ElementType;
  badge?: number;
  end?: boolean;
};

const Progress = () => {
  const { state, location } = useNavigation();
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    setProgress(0);
  }, [location?.pathname]);

  useEffect(() => {
    if (state === 'loading') {
      const timer = setInterval(() => {
        setProgress((oldProgress) => {
          if (oldProgress === 100) {
            clearInterval(timer);
            return 100;
          }
          const newProgress = oldProgress + 10;
          return newProgress > 100 ? 100 : newProgress;
        });
      }, 300);

      return () => {
        clearInterval(timer);
      };
    }
  }, [state]);

  if (state !== 'loading') {
    return null;
  }

  return (
    <div
      className="fixed left-0 top-0 z-40 h-1 bg-accent transition-all duration-200 ease-in-out"
      style={{ width: `${progress}%` }}
    ></div>
  );
};

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useUser();
  const logout = useLogout({
    onSuccess: () => {
      navigate(paths.auth.login.getHref('/'));
      // The reason the cache is emptied is because the next user of this browser must not see the chats and orders of this user.
      queryClient.removeQueries({
        predicate: ({ queryKey }) => queryKey[0] !== 'authenticated-user',
      });
    },
  });
  useLiveSignal();
  const unreadQuery = useUnreadCount();
  const unreadChats = useUnreadChats().data?.unread_count ?? 0;
  const unreadCount = unreadQuery.data?.unread_count ?? 0;
  const isAdmin = user.data?.is_admin ?? false;
  // The reason a buyer gets one seller link is because the other seller pages are empty until the first product exists.
  const canSell = isAdmin || (user.data?.is_seller ?? false);

  const navigationGroups: { label: string; items: SideNavigationItem[] }[] = [
    {
      label: 'Admin',
      items: [
        {
          name: 'All orders',
          to: paths.app.adminOrders.getHref(),
          icon: ClipboardList,
        },
        {
          name: 'Product reports',
          to: paths.app.adminProductReports.getHref(),
          icon: Flag,
        },
        {
          name: 'Chat reports',
          to: paths.app.adminChatReports.getHref(),
          icon: Flag,
        },
        {
          name: 'Banned users',
          to: paths.app.adminBannedUsers.getHref(),
          icon: Ban,
        },
        {
          name: 'Categories',
          to: paths.app.sellerCategories.getHref(),
          icon: Tags,
        },
      ],
    },
    {
      label: 'Store',
      items: [
        { name: 'Store', to: paths.products.getHref(), icon: Home },
        {
          name: 'My account',
          to: paths.app.root.getHref(),
          end: true,
          icon: CircleUser,
        },
        { name: 'Orders', to: paths.app.orders.getHref(), icon: Package },
        {
          name: 'Chat',
          to: paths.app.chats.getHref(),
          icon: MessageCircle,
          badge: unreadChats,
        },
        { name: 'Wishlist', to: paths.app.wishlist.getHref(), icon: Heart },
        { name: 'Profile', to: paths.app.profile.getHref(), icon: User2 },
      ],
    },
    {
      label: 'Account',
      items: [
        { name: 'Addresses', to: paths.app.addresses.getHref(), icon: MapPin },
        {
          name: 'Notifications',
          to: paths.app.notifications.getHref(),
          icon: Bell,
          badge: unreadCount,
        },
      ],
    },
    {
      label: 'Seller',
      items: canSell
        ? [
            {
              name: 'Shop dashboard',
              to: paths.app.sellerDashboard.getHref(),
              end: true,
              icon: BarChart3,
            },
            {
              name: 'Seller orders',
              to: paths.app.sellerOrders.getHref(),
              icon: ClipboardList,
            },
            {
              name: 'Balance',
              to: paths.app.sellerPayouts.getHref(),
              icon: Wallet,
            },
            {
              name: 'Seller products',
              to: paths.app.sellerProducts.getHref(),
              icon: Store,
            },
            {
              name: 'Reviews',
              to: paths.app.sellerReviews.getHref(),
              icon: Star,
            },
            {
              name: 'Bundle deals',
              to: paths.app.sellerBundleDeals.getHref(),
              icon: Gift,
            },
            {
              name: 'Flash sales',
              to: paths.app.sellerFlashSales.getHref(),
              icon: Zap,
            },
            {
              name: 'Vouchers',
              to: paths.app.sellerVouchers.getHref(),
              icon: Ticket,
            },
          ]
        : [
            {
              name: 'Start selling',
              to: paths.app.sellerProducts.getHref(),
              icon: Store,
            },
          ],
    },
  ];

  const renderNav = (compact = false) =>
    navigationGroups
      .filter((group) => group.label !== 'Admin' || isAdmin)
      .map((group) => (
        <div key={group.label} className="space-y-1">
          <p className="px-2 pt-3 text-xs font-semibold uppercase tracking-wider text-primary-foreground/60">
            {group.label}
          </p>
          {group.items.map((item) => (
            <NavLink
              key={item.name}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'group flex w-full items-center rounded-md px-2 py-1 font-medium text-primary-foreground/80 hover:bg-white/10 hover:text-primary-foreground',
                  compact ? 'min-h-11 text-base' : 'min-h-9 text-sm',
                  isActive && 'bg-white/10 text-primary-foreground',
                )
              }
            >
              <item.icon
                className="mr-3 size-5 shrink-0 text-primary-foreground/60 group-hover:text-primary-foreground"
                aria-hidden="true"
              />
              {item.name}
              {!!item.badge && (
                <span className="ml-auto rounded-full bg-background px-2 text-xs font-semibold text-primary">
                  {item.badge}
                </span>
              )}
            </NavLink>
          ))}
        </div>
      ));

  return (
    <div className="flex min-h-screen w-full flex-col bg-muted/40">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-md focus:bg-primary focus:px-4 focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <StoreHeader
        menu={
          <Drawer>
            <DrawerTrigger asChild>
              <Button
                size="icon"
                variant="ghost"
                className="-ml-2 hover:bg-white/10 hover:text-primary-foreground sm:hidden"
              >
                <Menu className="size-6" />
                <span className="sr-only">Toggle Menu</span>
              </Button>
            </DrawerTrigger>
            <DrawerContent
              side="left"
              className="overflow-y-auto bg-primary pt-10 text-primary-foreground sm:max-w-60"
            >
              <nav aria-label="Main" className="flex flex-col gap-1">
                {renderNav(true)}
              </nav>
            </DrawerContent>
          </Drawer>
        }
        account={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="overflow-hidden rounded-full hover:bg-white/10 hover:text-primary-foreground"
              >
                <span className="sr-only">Open user menu</span>
                {user.data?.avatar_url ? (
                  <img
                    src={user.data.avatar_url}
                    alt=""
                    className="size-8 rounded-full object-cover"
                  />
                ) : (
                  <User2 className="size-6 rounded-full" aria-hidden="true" />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => navigate(paths.app.profile.getHref())}
                className="block px-4 py-2 text-sm text-foreground"
              >
                Your profile
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="block w-full px-4 py-2 text-sm text-foreground"
                onClick={() => logout.mutate({})}
              >
                Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />
      <Progress />
      <aside className="fixed bottom-0 left-0 top-16 z-10 hidden w-60 border-t border-white/10 bg-primary sm:block">
        <nav aria-label="Main" className="h-full overflow-y-auto p-2">
          {renderNav()}
          {user.data && (
            <p className="px-2 pt-4 text-xs text-primary-foreground/60">
              Hi, {user.data.name}
            </p>
          )}
        </nav>
      </aside>
      <div className="flex flex-1 flex-col sm:pl-60">
        <main
          id="main-content"
          tabIndex={-1}
          className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] items-start gap-4 p-4 outline-none sm:px-6"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
