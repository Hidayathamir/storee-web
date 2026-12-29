import { formatPrice } from '@/utils/format';

import { useSellerBalance } from '../api/payouts';

export const Balance = ({ children }: { children?: React.ReactNode }) => {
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
        {children && <dd>{children}</dd>}
      </div>
    </dl>
  );
};
