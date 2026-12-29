import { Link } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import { useConversations } from '@/features/chat/api/chats';
import { PeerAvatar, peerName } from '@/features/chat/components/peer-avatar';
import { formatDate } from '@/utils/format';

const ChatsRoute = () => {
  const query = useConversations();
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <ContentLayout title="Chat">
      <Head title="Chat" />
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError && !query.data}
        onRetry={() => query.refetch()}
        loadingLabel="Loading chats"
        errorMessage="Could not load your chats."
        skeletonClassName="h-16 w-full"
      />
      {query.data && items.length === 0 && (
        <div className="rounded border bg-card p-8 text-center">
          <p className="font-medium">No chats yet</p>
          <p className="text-sm text-muted-foreground">
            Open a product and choose &quot;Chat with seller&quot;.
          </p>
        </div>
      )}
      <ul className="space-y-2">
        {items.map(({ peer, last_chat, unread_count }) => (
          <li key={peer.id}>
            <Link
              to={paths.app.chat.getHref(peer.id)}
              className="flex items-center gap-3 rounded border bg-card p-3 hover:shadow-sm"
            >
              <PeerAvatar peer={peer} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">
                  {peerName(peer)}
                </span>
                <span className="block truncate text-sm text-muted-foreground">
                  {last_chat.sender_id !== peer.id && 'You: '}
                  {last_chat.has_photo ? 'Photo' : last_chat.content}
                </span>
              </span>
              <span className="shrink-0 text-right text-xs text-muted-foreground">
                <span className="block">
                  {formatDate(last_chat.created_at)}
                </span>
                {unread_count > 0 && (
                  <span className="mt-1 inline-block rounded-full bg-primary px-2 font-semibold text-primary-foreground">
                    {unread_count} new
                  </span>
                )}
              </span>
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

export default ChatsRoute;
