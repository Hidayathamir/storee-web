import { useState } from 'react';
import { Link } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { QueryState } from '@/components/ui/query-state';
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
    <li className="flex flex-wrap items-start gap-3 rounded border bg-card p-3 text-sm">
      {report.product_image_url ? (
        <img
          src={report.product_image_url}
          alt=""
          loading="lazy"
          className="size-16 shrink-0 rounded object-cover"
        />
      ) : (
        <span aria-hidden="true" className="size-16 rounded bg-muted" />
      )}
      <div className="min-w-0 flex-1 basis-60">
        <p className="font-medium">
          {productReportReason(report.reason)}:{' '}
          {report.product_status === 'deleted' ? (
            name
          ) : (
            <Link
              to={paths.product.getHref(report.product_id)}
              className="text-primary underline underline-offset-4 hover:no-underline"
            >
              {name}
            </Link>
          )}{' '}
          ({report.product_status})
        </p>
        <p className="text-muted-foreground">
          {report.seller && `Shop: ${report.seller.name} · `}
          Reported by {report.reporter.name} (@{report.reporter.username}) ·{' '}
          {formatDate(report.created_at)}
        </p>
        {report.note && <p className="mt-1 break-words">{report.note}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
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
      </div>
    </li>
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
        isError={query.isError && !query.data}
        onRetry={() => query.refetch()}
        loadingLabel="Loading product reports"
        errorMessage="Could not load the product reports."
      />
      {query.data && items.length === 0 && (
        <p className="rounded border bg-card p-8 text-center">
          {resolved ? 'No resolved reports' : 'No open reports'}
        </p>
      )}
      <ul className="space-y-2">
        {items.map((report) => (
          <ReportRow key={report.id} report={report} />
        ))}
      </ul>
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
