import { SearchX } from 'lucide-react';
import { Fragment, useEffect, useLayoutEffect, useRef } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button, buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import {
  chatPhotoUrl,
  useBlockChat,
  useMarkChatRead,
  useThread,
} from '@/features/chat/api/chats';
import { MessageBubble } from '@/features/chat/components/message-bubble';
import { MessageForm } from '@/features/chat/components/message-form';
import { peerName } from '@/features/chat/components/peer-avatar';
import { ReportButton } from '@/features/chat/components/report-button';
import { useProduct } from '@/features/products/api/get-products';
import { usePageVisible } from '@/hooks/use-page-visible';
import type { ApiError } from '@/lib/api-client';
import { formatChatDay, isSameDay } from '@/utils/format';
import { toId } from '@/utils/to-id';

const Thread = ({ peerId }: { peerId: number }) => {
  const query = useThread(peerId);
  const { mutate: markRead } = useMarkChatRead();
  const block = useBlockChat();
  const [searchParams, setSearchParams] = useSearchParams();
  const askedQuery = useProduct({ id: Number(searchParams.get('product')) });
  const asked = askedQuery.data;
  const listRef = useRef<HTMLDivElement>(null);
  const peer = query.data?.pages[0]?.peer;
  const isBlocked = query.data?.pages[0]?.blocked ?? false;
  const newestFirst = query.data?.pages.flatMap((page) => page.items) ?? [];
  const newestId = newestFirst[0]?.id;
  const unreadId = newestFirst.find(
    (chat) => chat.sender_id === peerId && !chat.read_at,
  )?.id;

  const isVisible = usePageVisible();
  useEffect(() => {
    // The reason a hidden page waits is because nobody has seen the message yet.
    if (unreadId && isVisible) markRead({ peerId, upToId: unreadId });
    // The reason the time of the last answer is a dependency is because a failed request must be tried again.
  }, [markRead, peerId, unreadId, isVisible, query.dataUpdatedAt]);

  // The reason the distance to the bottom is kept is because older messages are added at the top, and they must not move the text that the user reads.
  const fromBottom = useRef(0);
  const lastNewestId = useRef<number>();
  const newestIsMine = !!newestId && newestFirst[0].sender_id !== peerId;
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const isNew = lastNewestId.current !== newestId;
    lastNewestId.current = newestId;
    if (isNew && (newestIsMine || fromBottom.current < 80))
      fromBottom.current = 0;
    if (!isNew || fromBottom.current === 0)
      list.scrollTop =
        list.scrollHeight - list.clientHeight - fromBottom.current;
  }, [newestId, newestIsMine, newestFirst.length]);
  const rememberPlace = () => {
    const list = listRef.current;
    if (list)
      fromBottom.current =
        list.scrollHeight - list.clientHeight - list.scrollTop;
  };

  const product =
    asked?.seller_id === peerId
      ? {
          id: asked.id,
          name: asked.name,
          image_url: asked.images?.[0] ?? '',
          price: asked.price,
        }
      : undefined;

  const title = peer ? peerName(peer) : 'Chat';
  if (!peerId || (query.error as ApiError | null)?.status === 404)
    return (
      <ContentLayout title="Chat">
        <Head title="Chat" />
        <EmptyState
          icon={SearchX}
          title="We cannot find this chat"
          hint="The link is wrong, or the user is gone."
        >
          <Link to={paths.app.chats.getHref()} className={buttonVariants()}>
            See all chats
          </Link>
        </EmptyState>
      </ContentLayout>
    );
  return (
    <ContentLayout title={title}>
      <Head title={title} />
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Link
          to={paths.app.chats.getHref()}
          className="mr-auto inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4 hover:no-underline"
        >
          ← All chats
        </Link>
        {peer && (
          <>
            {/* The reason the button waits is because only a user who wrote to you can be reported. */}
            {newestFirst.some((m) => m.sender_id === peerId) && (
              <ReportButton peerId={peerId} name={title} />
            )}
            <Button
              size="sm"
              variant="outline"
              isLoading={block.isPending}
              onClick={() => {
                if (
                  isBlocked ||
                  window.confirm(
                    `Block ${title}? You will not be able to send messages to each other. Orders still work.`,
                  )
                )
                  block.mutate({ peerId, blocked: !isBlocked });
              }}
            >
              {isBlocked ? 'Unblock' : 'Block'}
            </Button>
          </>
        )}
      </div>
      <QueryState
        isLoading={query.isLoading}
        isError={query.isLoadingError}
        onRetry={() => query.refetch()}
        loadingLabel="Loading messages"
        errorMessage="Could not load this chat."
      />
      {peer && (
        <div className="flex h-[calc(100dvh-19rem)] min-h-80 flex-col overflow-hidden rounded-lg border bg-card sm:h-[calc(100dvh-14rem)]">
          <div
            ref={listRef}
            role="log"
            aria-label="Messages"
            onScroll={rememberPlace}
            className="flex-1 space-y-2 overflow-y-auto bg-muted p-3 [overflow-anchor:none]"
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
            {[...newestFirst].reverse().map((chat, i, chats) => {
              const mine = chat.sender_id !== peerId;
              const isNewDay =
                i === 0 || !isSameDay(chats[i - 1].created_at, chat.created_at);
              return (
                <Fragment key={chat.id}>
                  {isNewDay && (
                    <p className="mx-auto w-fit rounded-full bg-background px-3 py-1 text-xs text-muted-foreground">
                      {formatChatDay(chat.created_at)}
                    </p>
                  )}
                  <MessageBubble
                    chat={chat}
                    isMine={mine}
                    author={mine ? 'You' : title}
                    photoUrl={chatPhotoUrl(chat.id)}
                  />
                </Fragment>
              );
            })}
          </div>
          {isBlocked && (
            <p className="border-t p-4 text-center text-sm text-muted-foreground">
              You blocked {title}. Unblock to send messages.
            </p>
          )}
          {/* The reason the form is only hidden is because a block must not delete the text that the user typed. */}
          <div hidden={isBlocked}>
            <MessageForm
              peerId={peerId}
              product={product}
              isProductLoading={askedQuery.isLoading}
              onProductDone={() => setSearchParams({}, { replace: true })}
            />
          </div>
        </div>
      )}
    </ContentLayout>
  );
};

const ChatThreadRoute = () => {
  const { userId } = useParams();
  return <Thread key={userId} peerId={toId(userId)} />;
};

export default ChatThreadRoute;
