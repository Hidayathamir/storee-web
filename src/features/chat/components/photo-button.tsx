import { ImagePlus } from 'lucide-react';
import { nanoid } from 'nanoid';
import { ChangeEvent, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useNotifications } from '@/components/ui/notifications';
import { shrinkPhoto } from '@/utils/shrink-photo';

import { useSendPhoto } from '../api/chats';

type Picked = { blob: Blob; url: string; id: string };

export const PhotoButton = ({ peerId }: { peerId: number }) => {
  const send = useSendPhoto();
  const input = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const isOpen = useRef(true);
  const [picked, setPicked] = useState<Picked>();
  const [isReading, setIsReading] = useState(false);
  const url = picked?.url;

  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
    };
  }, []);

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setIsReading(true);
    try {
      const blob = await shrinkPhoto(file);
      if (!isOpen.current) return;
      setPicked({ blob, url: URL.createObjectURL(blob), id: nanoid() });
    } catch {
      useNotifications.getState().addNotification({
        type: 'error',
        title: 'That did not work',
        message: 'This file is not a photo.',
      });
    } finally {
      setIsReading(false);
    }
  };

  const submit = () => {
    if (!picked || send.isPending) return;
    send.mutate(
      {
        recipient_id: peerId,
        photo: picked.blob,
        client_message_id: picked.id,
      },
      { onSuccess: () => setPicked(undefined) },
    );
  };

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label="Photo file"
        tabIndex={-1}
        className="hidden"
        onChange={pick}
      />
      <Button
        ref={button}
        type="button"
        size="icon"
        variant="outline"
        disabled={isReading}
        onClick={() => input.current?.click()}
      >
        <ImagePlus className="size-5" aria-hidden="true" />
        <span className="sr-only">Add photo</span>
      </Button>
      <Dialog
        open={!!picked}
        onOpenChange={(open) => {
          if (!open && !send.isPending) setPicked(undefined);
        }}
      >
        <DialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            button.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>Send this photo?</DialogTitle>
            <DialogDescription>
              Only you and the other person can see it, and an admin after a
              report.
            </DialogDescription>
          </DialogHeader>
          <img
            src={url}
            alt="What you will send"
            className="mx-auto max-h-[50vh] rounded"
          />
          <DialogFooter>
            <Button type="button" isLoading={send.isPending} onClick={submit}>
              Send photo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
