import { useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  BarChart3,
  Bell,
  Heart,
  Home,
  MapPin,
  MessageCircle,
  Package,
  ClipboardList,
  Flag,
  Gift,
  PanelLeft,
  ShoppingCart,
  User2,
  Star,
  Store,
  Tags,
  Zap,
  Wallet,
  Ticket,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, useNavigate, useNavigation } from 'react-router';

import logo from '@/assets/logo.svg';
import { Button } from '@/components/ui/button';
import { Drawer, DrawerContent, DrawerTrigger } from '@/components/ui/drawer';
import { paths } from '@/config/paths';
import { useCart } from '@/features/cart/api/cart'; // eslint-disable-line import/no-restricted-paths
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
import { Link } from '../ui/link';

import { CartLink } from './cart-link';

type SideNavigationItem = {
  name: string;
  to: string;
  icon: React.ElementType;
  badge?: number;
  end?: boolean;
};

const Logo = () => {
  return (
    <Link
      className="flex min-h-11 items-center text-primary-foreground"
      to={paths.home.getHref()}
    >
      <img className="h-8 w-auto" src={logo} alt="Storee" />
      <span className="text-sm font-semibold text-primary-foreground">
        Storee
      </span>
    </Link>
  );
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
      className="fixed left-0 top-0 h-1 bg-primary transition-all duration-200 ease-in-out"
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
  const cartQuery = useCart();
  const unreadQuery = useUnreadCount();
  const unreadChats = useUnreadChats().data?.unread_count ?? 0;
  const cartCount = cartQuery.data?.items?.length ?? 0;
  const unreadCount = unreadQuery.data?.unread_count ?? 0;
  // The reason the Seller group is hidden for buyers is because only users who own a product can use seller pages; is_seller comes from _current.
  const isAdmin = user.data?.is_admin ?? false;
  const isSeller = user.data?.is_seller ?? false;

  const navigationGroups: { label: string; items: SideNavigationItem[] }[] = [
    {
      label: 'Store',
      items: [
        { name: 'Store', to: paths.products.getHref(), icon: Home },
        {
          name: 'Cart',
          to: paths.app.cart.getHref(),
          icon: ShoppingCart,
          badge: cartCount,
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
      items: [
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
      ],
    },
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
  ];

  const renderNav = (compact = false) =>
    navigationGroups
      .filter(
        (group) =>
          (group.label !== 'Seller' || isSeller || isAdmin) &&
          (group.label !== 'Admin' || isAdmin),
      )
      .map((group) => (
        <div key={group.label} className="space-y-1">
          <p className="px-2 pt-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {group.label}
          </p>
          {group.items.map((item) => (
            <NavLink
              key={item.name}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'group flex w-full items-center rounded-md px-2 py-1 font-medium text-primary-foreground/70 hover:bg-accent hover:text-accent-foreground',
                  compact ? 'min-h-11 text-base' : 'min-h-9 text-sm',
                  isActive && 'bg-primary text-primary-foreground',
                )
              }
            >
              <item.icon
                className="mr-3 size-5 shrink-0 text-muted-foreground group-hover:text-accent-foreground"
                aria-hidden="true"
              />
              {item.name}
              {!!item.badge && (
                <span className="ml-auto rounded-full bg-primary px-2 text-xs font-semibold text-primary-foreground">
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
      <aside className="fixed inset-y-0 left-0 z-10 hidden w-60 flex-col border-r bg-primary sm:flex">
        <nav
          aria-label="Main"
          className="flex min-h-0 flex-1 flex-col overflow-y-auto p-2"
        >
          <div className="flex h-16 shrink-0 items-center px-4">
            <Logo />
          </div>
          <div className="flex flex-col gap-1">{renderNav()}</div>
          {user.data && (
            <p className="px-3 pt-4 text-xs text-muted-foreground">
              Hi, {user.data.name}
            </p>
          )}
        </nav>
      </aside>
      <div className="flex flex-col sm:gap-4 sm:py-4 sm:pl-60">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b bg-background px-4 sm:static sm:h-auto sm:justify-end sm:border-0 sm:bg-transparent sm:px-6">
          <Progress />
          <Drawer>
            <DrawerTrigger asChild>
              <Button size="icon" variant="outline" className="sm:hidden">
                <PanelLeft className="size-5" />
                <span className="sr-only">Toggle Menu</span>
              </Button>
            </DrawerTrigger>
            <DrawerContent
              side="left"
              className="overflow-y-auto bg-primary pt-10 text-primary-foreground sm:max-w-60"
            >
              <nav aria-label="Main" className="grid gap-6 text-lg font-medium">
                <div className="flex h-16 shrink-0 items-center px-4">
                  <Logo />
                </div>
                <div className="flex flex-col gap-1">{renderNav(true)}</div>
              </nav>
            </DrawerContent>
          </Drawer>
          <CartLink className="ml-auto sm:hidden" />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="overflow-hidden rounded-full"
              >
                <span className="sr-only">Open user menu</span>
                {user.data?.avatar_url ? (
                  <img
                    src={user.data.avatar_url}
                    alt=""
                    className="size-6 rounded-full object-cover"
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
                Your Profile
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="block w-full px-4 py-2 text-sm text-foreground"
                onClick={() => logout.mutate({})}
              >
                Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>
        <main
          id="main-content"
          tabIndex={-1}
          className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] items-start gap-4 p-4 outline-none sm:px-6 sm:py-0 md:gap-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
