import { useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import {
  reasonLabel,
  reportPhotoUrl,
  useChatReport,
  useResolveChatReport,
} from '@/features/chat/api/chat-reports';
import { MessageBubble } from '@/features/chat/components/message-bubble';
import { peerFullName, peerName } from '@/features/chat/components/peer-avatar';
import { BanButton } from '@/features/users/components/ban-button';
import { formatDate } from '@/utils/format';

const AdminChatReportRoute = () => {
  const id = Number(useParams().reportId);
  const query = useChatReport(id);
  const resolve = useResolveChatReport();
  const done = useRef<HTMLParagraphElement>(null);
  const report = query.data?.report;
  const chats = query.data?.chats ?? [];

  // The reason the focus moves is because the button that had it is gone.
  useEffect(() => {
    if (resolve.isSuccess && report?.resolved_at) done.current?.focus();
  }, [resolve.isSuccess, report?.resolved_at]);

  return (
    <ContentLayout title="Chat report">
      <Head title="Chat report" />
      <Link
        to={paths.app.adminChatReports.getHref()}
        className="inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4 hover:no-underline"
      >
        ← All reports
      </Link>
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError && !query.data}
        onRetry={() => query.refetch()}
        loadingLabel="Loading the report"
        errorMessage="Could not load this report."
      />
      {report && (
        <div className="space-y-4">
          <section className="space-y-1 rounded border bg-card p-4 text-sm">
            <h2 className="font-semibold">
              {reasonLabel(report.reason)}: {peerFullName(report.reported)}
            </h2>
            <p className="text-muted-foreground">
              Reported by {peerFullName(report.reporter)} ·{' '}
              {formatDate(report.created_at)}
            </p>
            {report.note && (
              <p className="whitespace-pre-wrap break-words">{report.note}</p>
            )}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              {report.reported_banned ? (
                <p className="font-medium text-destructive">
                  {peerName(report.reported)} is banned.
                </p>
              ) : (
                <BanButton
                  userId={report.reported.id}
                  name={peerFullName(report.reported)}
                  label={`Ban ${peerName(report.reported)}`}
                />
              )}
              {report.resolved_at ? (
                <p ref={done} tabIndex={-1} className="font-medium">
                  Resolved on {formatDate(report.resolved_at)}
                </p>
              ) : (
                <Button
                  size="sm"
                  isLoading={resolve.isPending}
                  onClick={() => resolve.mutate(id)}
                >
                  Mark as resolved
                </Button>
              )}
            </div>
          </section>
          <section
            aria-label="Reported messages"
            className="space-y-2 rounded border bg-card p-3"
          >
            {[...chats].reverse().map((chat) => {
              const isReporter = chat.sender_id === report.reporter.id;
              return (
                <MessageBubble
                  key={chat.id}
                  chat={chat}
                  isMine={isReporter}
                  author={peerName(
                    isReporter ? report.reporter : report.reported,
                  )}
                  photoUrl={reportPhotoUrl(id, chat.id)}
                  showAuthor
                />
              );
            })}
          </section>
        </div>
      )}
    </ContentLayout>
  );
};

export default AdminChatReportRoute;
