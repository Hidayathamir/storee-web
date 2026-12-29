import { X } from 'lucide-react';
import { nanoid } from 'nanoid';
import { FormEvent, KeyboardEvent, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ChatProduct } from '@/types/api';

import { useSendChat } from '../api/chats';

import { PhotoButton } from './photo-button';
import { ProductCard } from './product-card';

type MessageFormProps = {
  peerId: number;
  product?: ChatProduct;
  isProductLoading: boolean;
  onProductDone: () => void;
};

export const MessageForm = ({
  peerId,
  product,
  isProductLoading,
  onProductDone,
}: MessageFormProps) => {
  const send = useSendChat();
  const [text, setText] = useState('');
  // The reason a failed message keeps its id is because the server can have stored it before the connection broke, and the same id does not store it twice.
  const lastTry = useRef({ content: '', productId: product?.id, id: '' });
  const box = useRef<HTMLTextAreaElement>(null);
  const content = text.trim();

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!content || isProductLoading || send.isPending) return;
    const productId = product?.id;
    if (
      !lastTry.current.id ||
      lastTry.current.content !== content ||
      lastTry.current.productId !== productId
    )
      lastTry.current = { content, productId, id: nanoid() };
    send.mutate(
      {
        recipient_id: peerId,
        content,
        client_message_id: lastTry.current.id,
        product_id: productId,
      },
      {
        onSuccess: () => {
          lastTry.current.id = '';
          setText('');
          onProductDone();
        },
      },
    );
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <form onSubmit={submit} className="space-y-2 border-t p-3">
      {product && (
        <div className="flex items-center gap-2">
          <ProductCard product={product} />
          <Button
            type="button"
            size="icon"
            variant="outline"
            disabled={send.isPending}
            onClick={() => {
              onProductDone();
              box.current?.focus();
            }}
          >
            <X className="size-4" aria-hidden="true" />
            <span className="sr-only">Remove product</span>
          </Button>
        </div>
      )}
      <div className="flex items-end gap-2">
        <PhotoButton peerId={peerId} />
        <textarea
          ref={box}
          aria-label="Message"
          placeholder="Write a message"
          rows={2}
          maxLength={2000}
          value={text}
          readOnly={send.isPending}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          className="min-w-0 flex-1 resize-none rounded border bg-background px-3 py-2 text-sm"
        />
        <Button
          type="submit"
          isLoading={send.isPending}
          disabled={!content || isProductLoading}
        >
          Send
        </Button>
      </div>
    </form>
  );
};
