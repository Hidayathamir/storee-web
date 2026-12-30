import {
  Ban,
  Bell,
  ChevronRight,
  Flag,
  Heart,
  MapPin,
  MessageSquare,
  PackageCheck,
  ReceiptText,
  Star,
  Store,
  Tags,
  Truck,
  Undo2,
  User2,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { buttonVariants } from '@/components/ui/button';
import { paths } from '@/config/paths';
import { useChatReports } from '@/features/chat/api/chat-reports';
import { useUnreadChats } from '@/features/chat/api/chats';
import { useUnreadCount } from '@/features/notifications/api/notifications';
import { useOrders } from '@/features/orders/api/orders';
import { useProductReports } from '@/features/products/api/product-reports';
import { useUser } from '@/lib/auth';

const RETURNS = 'returns';
const ORDER_LINKS = [
  { name: 'To pay', status: 'pending_payment', icon: Wallet },
  { name: 'To ship', status: 'paid', icon: PackageCheck },
  { name: 'To receive', status: 'shipped', icon: Truck },
  { name: 'Returns', status: RETURNS, icon: Undo2 },
  { name: 'Completed', status: 'completed', icon: Star },
];

const MAX_COUNT = 9;

type RowProps = {
  to: string;
  name: string;
  icon: React.ElementType;
  badge?: number;
  badgeText?: string;
};

const Row = ({ to, name, icon: Icon, badge, badgeText = 'new' }: RowProps) => (
  <li>
    <Link
      to={to}
      className="flex min-h-14 items-center gap-3 px-4 text-sm font-medium hover:bg-accent"
    >
      <Icon className="size-5 text-muted-foreground" aria-hidden="true" />
      {name}
      {!!badge && (
        <span className="ml-auto rounded-full bg-primary px-2 text-xs font-semibold text-primary-foreground">
          {badge > MAX_COUNT && badgeText !== 'new' ? `${MAX_COUNT}+` : badge}{' '}
          {badgeText}
        </span>
      )}
      <ChevronRight
        className={
          badge
            ? 'size-5 text-muted-foreground'
            : 'ml-auto size-5 text-muted-foreground'
        }
        aria-hidden="true"
      />
    </Link>
  </li>
);

const useOrderCount = (status: string, enabled: boolean, scope?: 'all') => {
  const { data } = useOrders({
    params: { status, scope, limit: MAX_COUNT + 1 },
    queryConfig: { enabled },
  });
  return enabled ? (data?.pages[0]?.items.length ?? 0) : 0;
};

const OrderLink = ({
  name,
  status,
  icon: Icon,
}: (typeof ORDER_LINKS)[number]) => {
  const isOpen = status !== 'completed';
  const isReturn = status === RETURNS;
  const count =
    useOrderCount(isReturn ? 'return_requested' : status, isOpen) +
    useOrderCount('return_disputed', isReturn);
  return (
    <li>
      <Link
        to={paths.app.orders.getHref(status)}
        className="flex flex-col items-center gap-2 rounded-md py-2 hover:bg-accent"
      >
        <span className="relative">
          <Icon className="size-6" aria-hidden="true" />
          {count > 0 && (
            <span className="absolute -right-3 -top-2 min-w-5 rounded-full bg-buy px-1 text-center text-xs font-semibold leading-5 text-white">
              {count > MAX_COUNT ? `${MAX_COUNT}+` : count}
            </span>
          )}
        </span>
        {name}
      </Link>
    </li>
  );
};

const AdminRows = () => {
  const disputes = useOrderCount('return_disputed', true, 'all');
  const productReports =
    useProductReports(false).data?.pages[0]?.items.length ?? 0;
  const chatReports = useChatReports(false).data?.pages[0]?.items.length ?? 0;
  return (
    <ul className="divide-y overflow-hidden rounded-lg border bg-card">
      <Row
        to={paths.app.adminOrders.getHref()}
        name="All orders and returns"
        icon={ReceiptText}
        badge={disputes}
        badgeText="to decide"
      />
      <Row
        to={paths.app.adminProductReports.getHref()}
        name="Product reports"
        icon={Flag}
        badge={productReports}
        badgeText="open"
      />
      <Row
        to={paths.app.adminChatReports.getHref()}
        name="Chat reports"
        icon={Flag}
        badge={chatReports}
        badgeText="open"
      />
      <Row
        to={paths.app.adminBannedUsers.getHref()}
        name="Banned users"
        icon={Ban}
      />
      <Row
        to={paths.app.sellerCategories.getHref()}
        name="Categories"
        icon={Tags}
      />
    </ul>
  );
};

const AccountHomeRoute = () => {
  const user = useUser().data;
  const unreadChats = useUnreadChats().data?.unread_count;
  const unread = useUnreadCount().data?.unread_count;
  if (!user) return null;

  return (
    <ContentLayout title="My account">
      <div className="max-w-2xl space-y-4">
        <section className="flex items-center gap-4 rounded-lg border bg-card p-4">
          {user.avatar_url ? (
            <img
              src={user.avatar_url}
              alt=""
              className="size-14 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex size-14 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
            >
              <User2 className="size-7" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{user.name}</p>
            <p className="truncate text-sm text-muted-foreground">
              @{user.username}
            </p>
          </div>
          <Link
            to={paths.app.profile.getHref()}
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
          >
            Edit profile
          </Link>
        </section>

        <section className="rounded-lg border bg-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">My orders</h2>
            <Link
              to={paths.app.orders.getHref()}
              className="inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4 hover:no-underline"
            >
              See all
            </Link>
          </div>
          <ul className="mt-2 grid grid-cols-5 gap-1 text-center text-xs">
            {ORDER_LINKS.map((link) => (
              <OrderLink key={link.status} {...link} />
            ))}
          </ul>
        </section>

        <ul className="divide-y overflow-hidden rounded-lg border bg-card">
          <Row
            to={paths.app.chats.getHref()}
            name="Chat"
            icon={MessageSquare}
            badge={unreadChats}
          />
          <Row
            to={paths.app.notifications.getHref()}
            name="Notifications"
            icon={Bell}
            badge={unread}
          />
          <Row to={paths.app.wishlist.getHref()} name="Wishlist" icon={Heart} />
          <Row
            to={paths.app.addresses.getHref()}
            name="Addresses"
            icon={MapPin}
          />
        </ul>

        {user.is_admin && <AdminRows />}
        {user.is_seller ? (
          <ul className="divide-y overflow-hidden rounded-lg border bg-card">
            <Row
              to={paths.app.sellerDashboard.getHref()}
              name="My shop"
              icon={Store}
            />
            <Row
              to={paths.app.sellerOrders.getHref()}
              name="Orders of my shop"
              icon={ReceiptText}
            />
          </ul>
        ) : (
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4">
            <div>
              <h2 className="font-semibold">Sell on Storee</h2>
              <p className="text-sm text-muted-foreground">
                Your shop opens with your first product.
              </p>
            </div>
            <Link
              to={paths.app.sellerProducts.getHref()}
              className={buttonVariants({ size: 'sm' })}
            >
              Start selling
            </Link>
          </section>
        )}
      </div>
    </ContentLayout>
  );
};

export default AccountHomeRoute;
