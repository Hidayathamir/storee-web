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
import { reasonLabel, useChatReports } from '@/features/chat/api/chat-reports';
import {
  PeerAvatar,
  peerFullName,
} from '@/features/chat/components/peer-avatar';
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
        isError={query.isError && !query.data}
        onRetry={() => query.refetch()}
        loadingLabel="Loading chat reports"
        errorMessage="Could not load the chat reports."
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
          <ListRow
            key={report.id}
            media={<PeerAvatar peer={report.reported} />}
            title={
              <Link
                to={paths.app.adminChatReport.getHref(report.id)}
                className="text-primary underline underline-offset-4 hover:no-underline"
              >
                {reasonLabel(report.reason)}: {peerFullName(report.reported)}
              </Link>
            }
            badge={<ReportBadge isResolved={resolved} />}
          >
            {report.note && <p className="break-words">{report.note}</p>}
            <p className="break-words text-muted-foreground">
              Reported by {peerFullName(report.reporter)} ·{' '}
              {formatDate(report.created_at)}
            </p>
          </ListRow>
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

export default AdminChatReportsRoute;
