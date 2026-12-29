import { nanoid } from 'nanoid';
import { FormEvent, KeyboardEvent, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';

import { useSendChat } from '../api/chats';

export const MessageForm = ({ peerId }: { peerId: number }) => {
  const send = useSendChat();
  const [text, setText] = useState('');
  // The reason a failed message keeps its id is because the server can have stored it before the connection broke, and the same id does not store it twice.
  const lastTry = useRef({ content: '', id: '' });
  const content = text.trim();

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!content || send.isPending) return;
    if (lastTry.current.content !== content)
      lastTry.current = { content, id: nanoid() };
    send.mutate(
      {
        recipient_id: peerId,
        content,
        client_message_id: lastTry.current.id,
      },
      {
        onSuccess: () => {
          lastTry.current = { content: '', id: '' };
          setText('');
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
    <form onSubmit={submit} className="flex items-end gap-2 border-t p-3">
      <textarea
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
      <Button type="submit" isLoading={send.isPending} disabled={!content}>
        Send
      </Button>
    </form>
  );
};
