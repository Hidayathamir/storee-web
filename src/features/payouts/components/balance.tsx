import { Link } from 'react-router';

import { paths } from '@/config/paths';
import { formatPrice } from '@/utils/format';

import { useSellerBalance } from '../api/payouts';

export const Balance = () => {
  const { data } = useSellerBalance();
  if (!data) return null;
  return (
    <dl className="mb-4 grid gap-3 sm:grid-cols-2">
      <div className="rounded border bg-card p-4">
        <dt className="text-sm text-muted-foreground">Held by the platform</dt>
        <dd className="text-lg font-semibold">{formatPrice(data.held)}</dd>
        <dd className="text-xs text-muted-foreground">
          Yours when the buyer confirms the receipt, or 7 days after shipping.
        </dd>
      </div>
      <div className="rounded border bg-card p-4">
        <dt className="text-sm text-muted-foreground">Available</dt>
        <dd className="text-lg font-semibold">{formatPrice(data.available)}</dd>
        <dd className="text-xs text-muted-foreground">
          {formatPrice(data.released)} released, {formatPrice(data.paid_out)}{' '}
          paid out.
        </dd>
      </div>
    </dl>
  );
};

export const BalanceLine = () => {
  const { data } = useSellerBalance();
  if (!data) return null;
  return (
    <Link
      to={paths.app.sellerPayouts.getHref()}
      className="mb-4 flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border bg-card px-4 py-2 text-sm hover:bg-accent"
    >
      <span>
        Available <strong>{formatPrice(data.available)}</strong>
      </span>
      <span className="text-muted-foreground">
        Held {formatPrice(data.held)}
      </span>
      <span className="ml-auto font-medium underline underline-offset-4">
        Pay out
      </span>
    </Link>
  );
};
