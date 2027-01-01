import { Package } from 'lucide-react';
import { ReactNode } from 'react';
import { Link } from 'react-router';

import { paths } from '@/config/paths';
import { Order } from '@/types/api';
import { formatDate, formatPrice } from '@/utils/format';
import { plural } from '@/utils/plural';

import { OrderStatusBadge } from './order-status';

type OrderCardProps = { order: Order; note?: string; children?: ReactNode };

export const OrderCard = ({ order, note, children }: OrderCardProps) => (
  <Link
    to={paths.app.order.getHref(order.id)}
    className="flex items-center gap-3 rounded-lg border bg-card p-3 transition-shadow hover:shadow-md sm:p-4"
  >
    {order.items[0]?.image_url ? (
      <img
        src={order.items[0].image_url}
        alt=""
        loading="lazy"
        decoding="async"
        className="size-16 shrink-0 rounded-md object-cover"
      />
    ) : (
      <span
        aria-hidden="true"
        className="flex size-16 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"
      >
        <Package className="size-6" />
      </span>
    )}
    <div className="min-w-0 flex-1">
      <p className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm font-semibold">
        <span>Order #{order.id} </span>
        <OrderStatusBadge status={order.status} />
      </p>
      {children}
      <p className="truncate text-xs text-muted-foreground">
        {note}
        {plural(
          order.items.reduce((sum, item) => sum + item.quantity, 0),
          'item',
        )}
      </p>
      <p className="mt-1 flex items-baseline justify-between gap-3">
        <span className="text-xs text-muted-foreground">
          {formatDate(order.created_at)}
        </span>
        <span className="shrink-0 text-sm font-semibold">
          {formatPrice(order.total)}
        </span>
      </p>
    </div>
  </Link>
);
