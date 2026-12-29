import { ShoppingCart } from 'lucide-react';
import { Link } from 'react-router';

import { paths } from '@/config/paths';
import { useCart } from '@/features/cart/api/cart'; // eslint-disable-line import/no-restricted-paths
import { useUser } from '@/lib/auth';
import { cn } from '@/utils/cn';

export const CartLink = ({ className }: { className?: string }) => {
  const loggedIn = !!useUser().data;
  const count =
    useCart({ queryConfig: { enabled: loggedIn } }).data?.items?.length ?? 0;
  return (
    <Link
      to={paths.app.cart.getHref()}
      aria-label={count > 0 ? `Cart, ${count} products` : 'Cart'}
      className={cn(
        'relative inline-flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-accent',
        className,
      )}
    >
      <ShoppingCart className="size-6" aria-hidden="true" />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold text-primary-foreground"
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );
};
