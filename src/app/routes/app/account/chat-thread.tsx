import { useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import { useMarkChatRead, useThread } from '@/features/chat/api/chats';
import { MessageForm } from '@/features/chat/components/message-form';
import { peerName } from '@/features/chat/components/peer-avatar';
import { cn } from '@/utils/cn';

const Thread = ({ peerId }: { peerId: number }) => {
  const query = useThread(peerId);
  const { mutate: markRead } = useMarkChatRead();
  const listRef = useRef<HTMLDivElement>(null);
  const peer = query.data?.pages[0]?.peer;
  const newestFirst = query.data?.pages.flatMap((page) => page.items) ?? [];
  const newestId = newestFirst[0]?.id;
  const unreadId = newestFirst.find(
    (chat) => chat.sender_id === peerId && !chat.read_at,
  )?.id;

  useEffect(() => {
    if (unreadId) markRead({ peerId, upToId: unreadId });
  }, [markRead, peerId, unreadId]);

  useEffect(() => {
    if (listRef.current)
      listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [newestId]);

  const title = peer ? peerName(peer) : 'Chat';
  return (
    <ContentLayout title={title}>
      <Head title={title} />
      <Link
        to={paths.app.chats.getHref()}
        className="inline-flex min-h-11 items-center text-sm text-primary hover:underline"
      >
        ← All chats
      </Link>
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError && !query.data}
        onRetry={() => query.refetch()}
        loadingLabel="Loading messages"
        errorMessage="Could not load this chat."
      />
      {peer && (
        <div className="flex h-[70vh] flex-col rounded border bg-card">
          <div
            ref={listRef}
            role="log"
            aria-label="Messages"
            className="flex-1 space-y-2 overflow-y-auto p-3"
          >
            {query.hasNextPage && (
              <div className="text-center">
                <Button
                  size="sm"
                  variant="outline"
                  isLoading={query.isFetchingNextPage}
                  onClick={() => query.fetchNextPage()}
                >
                  Older messages
                </Button>
              </div>
            )}
            {newestFirst.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No messages yet. Say hello to {title}.
              </p>
            )}
            {[...newestFirst].reverse().map((chat) => {
              const mine = chat.sender_id !== peerId;
              return (
                <div
                  key={chat.id}
                  className={cn(
                    'w-fit max-w-[80%] rounded-lg px-3 py-2 text-sm',
                    mine
                      ? 'ml-auto bg-primary text-primary-foreground'
                      : 'bg-muted text-foreground',
                  )}
                >
                  <p className="whitespace-pre-wrap break-words">
                    {chat.content}
                  </p>
                  <p className="text-right text-xs opacity-70">
                    {new Date(chat.created_at).toLocaleString()}
                    {mine && chat.read_at && ' · Read'}
                  </p>
                </div>
              );
            })}
          </div>
          <MessageForm peerId={peerId} />
        </div>
      )}
    </ContentLayout>
  );
};

const ChatThreadRoute = () => {
  const { userId } = useParams();
  return <Thread key={userId} peerId={Number(userId)} />;
};

export default ChatThreadRoute;
