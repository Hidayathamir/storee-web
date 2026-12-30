import { Flag } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { List, ListRow } from '@/components/ui/list-row';
import { QueryState } from '@/components/ui/query-state';
import { ReportBadge } from '@/components/ui/status-badge';
import { paths } from '@/config/paths';
import {
  productReportReason,
  useProductReports,
  useResolveProductReport,
} from '@/features/products/api/product-reports';
import { RemoveProductButton } from '@/features/products/components/remove-product-button';
import { ProductReport } from '@/types/api';
import { formatDate } from '@/utils/format';

const ReportRow = ({ report }: { report: ProductReport }) => {
  const resolve = useResolveProductReport();
  const name = report.product_name;
  return (
    <ListRow
      media={
        report.product_image_url ? (
          <img
            src={report.product_image_url}
            alt=""
            loading="lazy"
            className="size-16 shrink-0 rounded object-cover"
          />
        ) : (
          <span aria-hidden="true" className="size-16 rounded bg-muted" />
        )
      }
      title={
        report.product_status === 'deleted' ? (
          name
        ) : (
          <Link
            to={paths.product.getHref(report.product_id)}
            className="text-primary underline underline-offset-4 hover:no-underline"
          >
            {name}
          </Link>
        )
      }
      badge={<ReportBadge isResolved={!!report.resolved_at} />}
      actions={
        <>
          {!report.resolved_at && (
            <Button
              size="sm"
              variant="outline"
              isLoading={resolve.isPending}
              onClick={() => resolve.mutate(report.id)}
            >
              Keep product
            </Button>
          )}
          <RemoveProductButton
            productId={report.product_id}
            name={name}
            status={report.product_status}
          />
        </>
      }
    >
      <p>{productReportReason(report.reason)}</p>
      <p className="text-muted-foreground">
        {report.product_status === 'active'
          ? 'Buyers can still buy it.'
          : 'Buyers cannot buy it.'}
      </p>
      {report.note && <p className="break-words">{report.note}</p>}
      <p className="break-words text-muted-foreground">
        {report.seller && `Shop: ${report.seller.name} · `}
        Reported by {report.reporter.name} (@{report.reporter.username}) ·{' '}
        {formatDate(report.created_at)}
      </p>
    </ListRow>
  );
};

const AdminProductReportsRoute = () => {
  const [resolved, setResolved] = useState(false);
  const query = useProductReports(resolved);
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <ContentLayout title="Product reports">
      <Head title="Product reports" />
      <div className="mb-4 flex gap-2" role="group" aria-label="Filter reports">
        {[false, true].map((value) => (
          <Button
            key={String(value)}
            size="sm"
            className="rounded-full"
            variant={resolved === value ? 'default' : 'outline'}
            aria-pressed={resolved === value}
            onClick={() => setResolved(value)}
          >
            {value ? 'Resolved' : 'Open'}
          </Button>
        ))}
      </div>
      <QueryState
        isLoading={query.isLoading}
        isError={query.isLoadingError}
        onRetry={() => query.refetch()}
        loadingLabel="Loading product reports"
        errorMessage="Could not load the product reports."
      />
      {query.data && items.length === 0 && (
        <EmptyState
          icon={Flag}
          title={resolved ? 'No resolved reports' : 'No open reports'}
          hint={
            resolved
              ? 'Reports that you close show here.'
              : 'New reports from users show here.'
          }
        />
      )}
      <List>
        {items.map((report) => (
          <ReportRow key={report.id} report={report} />
        ))}
      </List>
      {query.hasNextPage && (
        <Button
          className="mt-4"
          variant="outline"
          isLoading={query.isFetchingNextPage}
          onClick={() => query.fetchNextPage()}
        >
          Load more
        </Button>
      )}
    </ContentLayout>
  );
};

export default AdminProductReportsRoute;
