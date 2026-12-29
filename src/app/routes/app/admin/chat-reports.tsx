import { useState } from 'react';
import { Link } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import { reasonLabel, useChatReports } from '@/features/chat/api/chat-reports';
import { peerFullName } from '@/features/chat/components/peer-avatar';
import { formatDate } from '@/utils/format';

const AdminChatReportsRoute = () => {
  const [resolved, setResolved] = useState(false);
  const query = useChatReports(resolved);
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <ContentLayout title="Chat reports">
      <Head title="Chat reports" />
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
        loadingLabel="Loading chat reports"
        errorMessage="Could not load the chat reports."
      />
      {query.data && items.length === 0 && (
        <p className="rounded border bg-card p-8 text-center">
          {resolved ? 'No resolved reports' : 'No open reports'}
        </p>
      )}
      <ul className="space-y-2">
        {items.map((report) => (
          <li key={report.id}>
            <Link
              to={paths.app.adminChatReport.getHref(report.id)}
              className="block rounded border bg-card p-3 text-sm hover:shadow-sm"
            >
              <span className="block font-medium">
                {reasonLabel(report.reason)}: {peerFullName(report.reported)}
              </span>
              <span className="block truncate text-muted-foreground">
                Reported by {peerFullName(report.reporter)} ·{' '}
                {formatDate(report.created_at)}
              </span>
              {report.note && (
                <span className="block truncate">{report.note}</span>
              )}
            </Link>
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
          Load more
        </Button>
      )}
    </ContentLayout>
  );
};

export default AdminChatReportsRoute;
