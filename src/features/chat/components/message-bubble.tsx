import { Chat } from '@/types/api';
import { cn } from '@/utils/cn';
import { formatDate } from '@/utils/format';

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
      'w-fit max-w-[80%] space-y-1 rounded-lg px-3 py-2 text-sm',
      isMine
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
      <span className={showAuthor ? 'font-semibold' : 'sr-only'}>
        {author}:{' '}
      </span>
      {chat.content}
    </p>
    {chat.has_photo && (
      <a href={photoUrl} target="_blank" rel="noreferrer" className="block">
        <img
          src={photoUrl}
          alt={`Sent by ${isMine ? 'you' : author}`}
          className="size-48 rounded object-cover"
        />
      </a>
    )}
    <p className="text-right text-xs opacity-70">
      {formatDate(chat.created_at)}
      {isMine && chat.read_at && ' · Read'}
    </p>
  </div>
);
