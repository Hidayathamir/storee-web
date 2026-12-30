import { MessageCircle } from 'lucide-react';
import { Link } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { buttonVariants, Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import { useConversations } from '@/features/chat/api/chats';
import { PeerAvatar, peerName } from '@/features/chat/components/peer-avatar';
import { cn } from '@/utils/cn';
import { formatChatDay, formatTime, isSameDay } from '@/utils/format';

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
        <EmptyState
          icon={MessageCircle}
          title="No chats yet"
          hint="Open a product and choose “Chat with seller”."
        >
          <Link to={paths.products.getHref()} className={buttonVariants()}>
            Browse products
          </Link>
        </EmptyState>
      )}
      <ul className="divide-y overflow-hidden rounded-lg border bg-card empty:hidden">
        {items.map(({ peer, last_chat, unread_count }) => (
          <li key={peer.id}>
            <Link
              to={paths.app.chat.getHref(peer.id)}
              className="flex items-center gap-3 p-4 hover:bg-accent"
            >
              <PeerAvatar peer={peer} className="size-12" />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span
                    className={cn(
                      'truncate text-base',
                      unread_count > 0 ? 'font-semibold' : 'font-medium',
                    )}
                  >
                    {peerName(peer)}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {isSameDay(last_chat.created_at, Date.now())
                      ? formatTime(last_chat.created_at)
                      : formatChatDay(last_chat.created_at)}
                  </span>
                </span>
                <span className="mt-0.5 flex items-center justify-between gap-3">
                  <span
                    className={cn(
                      'truncate text-sm',
                      unread_count > 0
                        ? 'font-medium text-foreground'
                        : 'text-muted-foreground',
                    )}
                  >
                    {last_chat.sender_id !== peer.id && 'You: '}
                    {last_chat.has_photo ? 'Photo' : last_chat.content}
                  </span>
                  {unread_count > 0 && (
                    <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                      {unread_count} new
                    </span>
                  )}
                </span>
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
