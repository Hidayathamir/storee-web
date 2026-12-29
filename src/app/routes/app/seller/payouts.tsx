import { Banknote } from 'lucide-react';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { QueryState } from '@/components/ui/query-state';
import { usePayouts } from '@/features/payouts/api/payouts';
import { Balance } from '@/features/payouts/components/balance';
import { PayoutForm } from '@/features/payouts/components/payout-form';
import { formatPrice, formatDate } from '@/utils/format';

const SellerPayoutsRoute = () => {
  const query = usePayouts();
  const payouts = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <ContentLayout title="Seller balance">
      <Balance />
      <PayoutForm />
      <h2 className="mb-3 mt-8 font-semibold">Payouts</h2>
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError && !query.data}
        onRetry={() => query.refetch()}
        loadingLabel="Loading payouts"
        errorMessage="Could not load the payouts."
      />
      {query.data && payouts.length === 0 && (
        <EmptyState
          icon={Banknote}
          title="No payouts yet"
          hint="You get the money of an order after the buyer receives it."
        />
      )}
      <ul className="space-y-2">
        {payouts.map((payout) => (
          <li
            key={payout.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded border bg-card p-3 text-sm"
          >
            <div>
              <p className="font-medium">
                {payout.bank_name} ••••{payout.account_ending}
              </p>
              <p className="text-xs text-muted-foreground">
                {payout.account_name} · {formatDate(payout.created_at)}
              </p>
            </div>
            <p className="font-semibold">{formatPrice(payout.amount)}</p>
          </li>
        ))}
      </ul>
      {query.hasNextPage && (
        <Button
          className="mt-4"
          variant="outline"
          isLoading={query.isFetchingNextPage}
          onClick={() => query.fetchNextPage()}
        >
          Load more payouts
        </Button>
      )}
    </ContentLayout>
  );
};

export default SellerPayoutsRoute;
