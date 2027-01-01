import {
  Bell,
  CircleCheck,
  CircleX,
  Clock,
  MessageSquare,
  Package,
  PackageX,
  RotateCcw,
  Star,
  Truck,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router';

import { paths } from '@/config/paths';
import { Notification } from '@/types/api';
import { cn } from '@/utils/cn';
import { formatDate } from '@/utils/format';

import { useMarkRead } from '../api/notifications';

const ICONS: Record<string, React.ElementType> = {
  order_paid: Wallet,
  order_shipped: Truck,
  order_delivered: Package,
  order_completed: CircleCheck,
  order_cancelled: CircleX,
  order_late_payment: Clock,
  order_not_shipped: Clock,
  order_shop_closed: CircleX,
  order_refunded: RotateCcw,
  order_return_rejected: RotateCcw,
  order_return_disputed: RotateCcw,
  seller_to_ship: Package,
  seller_paid_out: Wallet,
  seller_not_shipped: Clock,
  seller_cancelled: CircleX,
  seller_refunded: RotateCcw,
  seller_return_requested: RotateCcw,
  product_removed: PackageX,
  review_received: Star,
  review_replied: MessageSquare,
};

const targetOf = (n: Notification) => {
  if (n.order_id)
    return { to: paths.app.order.getHref(n.order_id), text: 'View order' };
  if (n.type === 'review_received')
    return { to: paths.app.sellerReviews.getHref(), text: 'View review' };
  if (!n.product_id) return undefined;
  const product = paths.product.getHref(n.product_id);
  return n.type === 'review_replied'
    ? { to: `${product}#reviews`, text: 'View reply' }
    : { to: product, text: 'View product' };
};

export const NotificationRow = ({
  notification: n,
}: {
  notification: Notification;
}) => {
  const markRead = useMarkRead();
  const Icon = ICONS[n.type] ?? Bell;
  const target = targetOf(n);
  const isUnread = !n.read_at;
  const read = () => {
    if (isUnread) markRead.mutate(n.id);
  };
  const className = cn(
    'flex w-full items-start gap-3 p-4 text-left text-sm hover:bg-accent',
    isUnread && 'bg-sky-50',
  );
  const content = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-full',
          isUnread
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted text-muted-foreground',
        )}
      >
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block', isUnread && 'font-semibold')}>
          {n.title}
        </span>
        <span className="block break-words">{n.message}</span>
        <span className="mt-1 flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
          <span>{formatDate(n.created_at)}</span>
          <span className="font-medium text-primary underline underline-offset-4">
            {target ? target.text : isUnread && 'Mark read'}
          </span>
        </span>
      </span>
      {isUnread && (
        <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-sky-600">
          <span className="sr-only">New</span>
        </span>
      )}
    </>
  );
  return target ? (
    <Link to={target.to} className={className} onClick={read}>
      {content}
    </Link>
  ) : (
    <button type="button" className={className} onClick={read}>
      {content}
    </button>
  );
};
