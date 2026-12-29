import { useEffect, useLayoutEffect, useRef } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import {
  chatPhotoUrl,
  useMarkChatRead,
  useThread,
} from '@/features/chat/api/chats';
import { MessageForm } from '@/features/chat/components/message-form';
import { peerName } from '@/features/chat/components/peer-avatar';
import { ProductCard } from '@/features/chat/components/product-card';
import { useProduct } from '@/features/products/api/get-products';
import { cn } from '@/utils/cn';

const Thread = ({ peerId }: { peerId: number }) => {
  const query = useThread(peerId);
  const { mutate: markRead } = useMarkChatRead();
  const [searchParams, setSearchParams] = useSearchParams();
  const askedQuery = useProduct({ id: Number(searchParams.get('product')) });
  const asked = askedQuery.data;
  const listRef = useRef<HTMLDivElement>(null);
  const peer = query.data?.pages[0]?.peer;
  const newestFirst = query.data?.pages.flatMap((page) => page.items) ?? [];
  const newestId = newestFirst[0]?.id;
  const unreadId = newestFirst.find(
    (chat) => chat.sender_id === peerId && !chat.read_at,
  )?.id;

  useEffect(() => {
    if (unreadId) markRead({ peerId, upToId: unreadId });
    // The reason the time of the last answer is a dependency is because a failed request must be tried again.
  }, [markRead, peerId, unreadId, query.dataUpdatedAt]);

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
            onScroll={rememberPlace}
            className="flex-1 space-y-2 overflow-y-auto p-3 [overflow-anchor:none]"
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
                    'w-fit max-w-[80%] space-y-1 rounded-lg px-3 py-2 text-sm',
                    mine
                      ? 'ml-auto bg-primary text-primary-foreground'
                      : 'bg-muted text-foreground',
                  )}
                >
                  {chat.product && <ProductCard product={chat.product} />}
                  {chat.product_id && !chat.product && (
                    <p className="italic opacity-70">
                      This product is not for sale any more.
                    </p>
                  )}
                  <p className="whitespace-pre-wrap break-words">
                    <span className="sr-only">{mine ? 'You' : title}: </span>
                    {chat.content}
                  </p>
                  {chat.has_photo && (
                    <a
                      href={chatPhotoUrl(chat.id)}
                      target="_blank"
                      rel="noreferrer"
                      className="block"
                    >
                      <img
                        src={chatPhotoUrl(chat.id)}
                        alt={`Sent by ${mine ? 'you' : title}`}
                        className="size-48 rounded object-cover"
                      />
                    </a>
                  )}
                  <p className="text-right text-xs opacity-70">
                    {new Date(chat.created_at).toLocaleString()}
                    {mine && chat.read_at && ' · Read'}
                  </p>
                </div>
              );
            })}
          </div>
          <MessageForm
            peerId={peerId}
            product={product}
            isProductLoading={askedQuery.isLoading}
            onProductDone={() => setSearchParams({}, { replace: true })}
          />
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
