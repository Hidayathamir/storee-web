import { ImagePlus } from 'lucide-react';
import { useRef } from 'react';

import { Button } from '@/components/ui/button';

import {
  MAX_RETURN_PHOTOS,
  returnPhotoUrl,
  useSendReturn,
} from '../api/return-photos';

type ReturnPhotosProps = {
  orderId: number;
  ids: number[];
  canAdd: boolean;
};

export const ReturnPhotos = ({ orderId, ids, canAdd }: ReturnPhotosProps) => {
  const send = useSendReturn(orderId);
  const input = useRef<HTMLInputElement>(null);
  const free = MAX_RETURN_PHOTOS - ids.length;
  const showAdd = canAdd && free > 0;
  if (!ids.length && !showAdd) return null;
  return (
    <div className="my-3 flex flex-wrap gap-3">
      {ids.map((id, i) => (
        <a
          key={id}
          href={returnPhotoUrl(orderId, id)}
          target="_blank"
          rel="noreferrer"
        >
          <img
            src={returnPhotoUrl(orderId, id)}
            alt={`Return, ${i + 1} of ${ids.length}`}
            className="size-24 rounded-md border object-cover"
          />
        </a>
      ))}
      {showAdd && (
        <>
          <Button
            type="button"
            variant="outline"
            className="size-24"
            isLoading={send.isPending}
            onClick={() => input.current?.click()}
          >
            <ImagePlus className="mx-auto size-5" aria-hidden="true" />
            Add photo
          </Button>
          <input
            ref={input}
            type="file"
            multiple
            accept="image/*"
            aria-label="Return photo files"
            tabIndex={-1}
            className="hidden"
            onChange={(event) => {
              const photos = [...(event.target.files ?? [])].slice(0, free);
              event.target.value = '';
              if (photos.length) send.mutate({ photos });
            }}
          />
        </>
      )}
    </div>
  );
};
