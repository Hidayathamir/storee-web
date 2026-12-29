import { PhotoLink } from '@/components/ui/photo-link';
import { Chat } from '@/types/api';
import { cn } from '@/utils/cn';
import { formatDate, formatTime } from '@/utils/format';

import { ProductCard } from './product-card';

type MessageBubbleProps = {
  chat: Chat;
  isMine: boolean;
  author: string;
  photoUrl: string;
  showAuthor?: boolean;
};

export const MessageBubble = ({
  chat,
  isMine,
  author,
  photoUrl,
  showAuthor = false,
}: MessageBubbleProps) => (
  <div
    className={cn(
      'w-fit max-w-[80%] space-y-1 rounded-2xl px-3 py-2 text-sm shadow-sm',
      isMine
        ? 'ml-auto rounded-br-sm bg-primary text-primary-foreground'
        : 'rounded-bl-sm border bg-card text-foreground',
    )}
  >
    {chat.product && <ProductCard product={chat.product} />}
    {chat.product_id && !chat.product && (
      <p className="italic opacity-70">
        This product is not for sale any more.
      </p>
    )}
    <p className="whitespace-pre-wrap break-words">
      <span className={showAuthor ? 'font-semibold' : 'sr-only'}>
        {author}:{' '}
      </span>
      {chat.content}
    </p>
    {chat.has_photo && (
      <PhotoLink
        src={photoUrl}
        title={`Photo from ${isMine ? 'you' : author}`}
        className="block"
      >
        <img
          src={photoUrl}
          alt={`Sent by ${isMine ? 'you' : author}`}
          className="size-56 rounded-lg object-cover"
        />
      </PhotoLink>
    )}
    <p className="text-right text-xs opacity-70">
      {showAuthor ? formatDate(chat.created_at) : formatTime(chat.created_at)}
      {isMine && chat.read_at && ' · Read'}
    </p>
  </div>
);
