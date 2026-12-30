import { ImagePlus, Star, X } from 'lucide-react';
import { nanoid } from 'nanoid';
import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import { ProductReview } from '@/types/api';
import { shrinkPhoto } from '@/utils/shrink-photo';

import { MAX_REVIEW_PHOTOS, NewPhoto, useSaveReview } from '../api/reviews';

type ReviewFormProps = {
  productId: number;
  review?: ProductReview;
  onStart?: () => void;
  onDone?: () => void;
  onCancel?: () => void;
};

export const ReviewForm = ({
  productId,
  review,
  onStart,
  onDone,
  onCancel,
}: ReviewFormProps) => {
  const save = useSaveReview();
  const input = useRef<HTMLInputElement>(null);
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [hovered, setHovered] = useState(0);
  const [showError, setShowError] = useState(false);
  const [removed, setRemoved] = useState<number[]>([]);
  const [added, setAdded] = useState<NewPhoto[]>([]);
  const [isReading, setIsReading] = useState(false);
  const urls = useRef<string[]>([]);
  const isSending = useRef(false);
  const savedId = useRef<number>();
  const deletedIds = useRef<number[]>([]);
  const kept = (review?.photos ?? []).filter((p) => !removed.includes(p.id));

  useEffect(() => {
    const created = urls.current;
    return () => created.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const free = MAX_REVIEW_PHOTOS - kept.length - added.length;
  const labelId = `rating-label-${review?.id ?? 'new'}`;

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])].slice(0, free);
    event.target.value = '';
    setIsReading(true);
    for (const file of files) {
      try {
        const blob = await shrinkPhoto(file);
        const url = URL.createObjectURL(blob);
        urls.current.push(url);
        setAdded((old) => [...old, { id: nanoid(), blob, url }]);
      } catch {
        useNotifications.getState().addNotification({
          type: 'error',
          title: 'That did not work',
          message: `${file.name} is not a photo.`,
        });
      }
    }
    setIsReading(false);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!rating) {
      setShowError(true);
      return;
    }
    if (isSending.current) return;
    isSending.current = true;
    const text = new FormData(event.currentTarget).get('review_text');
    onStart?.();
    save.mutate(
      {
        productId,
        reviewId: savedId.current ?? review?.id,
        rating,
        review_text: String(text ?? '').trim(),
        // The reason only photos of the review are sent is because the answer to a delete can get lost, and a second delete then fails.
        removedPhotoIds: (review?.photos ?? [])
          .map((photo) => photo.id)
          .filter(
            (id) => removed.includes(id) && !deletedIds.current.includes(id),
          ),
        newPhotos: added,
        onSaved: (id) => {
          savedId.current = id;
        },
        onPhotoRemoved: (id) => deletedIds.current.push(id),
        onPhotoSent: (photo) =>
          setAdded((old) => old.filter((p) => p !== photo)),
      },
      {
        onSettled: () => {
          isSending.current = false;
        },
        onSuccess: () => onDone?.(),
      },
    );
  };

  const photos = [
    ...kept.map((photo) => ({
      key: `kept-${photo.id}`,
      url: photo.url,
      remove: () => setRemoved((old) => [...old, photo.id]),
    })),
    ...added.map((photo) => ({
      key: photo.id,
      url: photo.url,
      remove: () => setAdded((old) => old.filter((p) => p !== photo)),
    })),
  ];

  return (
    <form
      aria-label={review ? 'Edit your review' : 'Write a review'}
      className="space-y-4 rounded border bg-card p-4"
      onSubmit={submit}
    >
      <div>
        <p className="text-sm font-medium" id={labelId}>
          Your rating
        </p>
        <div
          role="group"
          aria-labelledby={labelId}
          className="mt-1 flex gap-1"
          onMouseLeave={() => setHovered(0)}
        >
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={rating === value}
              aria-label={`${value} star${value === 1 ? '' : 's'}`}
              className="flex size-11 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => setRating(value)}
              onMouseEnter={() => setHovered(value)}
            >
              <Star
                aria-hidden="true"
                className={
                  (hovered || rating) >= value
                    ? 'size-6 fill-amber-400 text-amber-400'
                    : 'size-6 text-muted-foreground'
                }
              />
            </button>
          ))}
        </div>
        {showError && !rating ? (
          <p role="alert" className="mt-1 text-sm text-destructive">
            Select a rating from 1 to 5 stars.
          </p>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">
            {rating ? `${rating} of 5 stars` : 'Select a rating'}
          </p>
        )}
      </div>
      <label className="block text-sm font-medium">
        Review (optional)
        <textarea
          name="review_text"
          maxLength={2000}
          defaultValue={review?.review_text}
          className="mt-1 flex min-h-20 w-full rounded-md border bg-transparent px-3 py-2 text-sm font-normal"
        />
      </label>
      <div>
        <p className="text-sm font-medium">
          Photos ({photos.length} of {MAX_REVIEW_PHOTOS}), everybody can see
          them
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          {photos.map((photo, i) => (
            <div key={photo.key} className="relative">
              <img
                src={photo.url}
                alt={`Your review, ${i + 1} of ${photos.length}`}
                className="size-24 rounded-md border object-cover"
              />
              <button
                type="button"
                aria-label={`Remove photo ${i + 1}`}
                onClick={photo.remove}
                disabled={save.isPending}
                className="absolute -right-3 -top-3 flex size-11 items-center justify-center rounded-full"
              >
                <span className="flex size-7 items-center justify-center rounded-full border bg-card shadow">
                  <X className="size-4" aria-hidden="true" />
                </span>
              </button>
            </div>
          ))}
          {free > 0 && (
            <Button
              type="button"
              variant="outline"
              className="size-24 flex-col"
              disabled={isReading || save.isPending}
              onClick={() => input.current?.click()}
            >
              <ImagePlus className="mx-auto size-5" aria-hidden="true" />
              Add photo
            </Button>
          )}
        </div>
        <input
          ref={input}
          type="file"
          multiple
          accept="image/*"
          aria-label="Review photo files"
          tabIndex={-1}
          className="hidden"
          onChange={pick}
        />
      </div>
      <div className="flex gap-2">
        <Button
          type="submit"
          size="sm"
          isLoading={save.isPending}
          disabled={isReading}
        >
          {review ? 'Save review' : 'Add review'}
        </Button>
        {review && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={save.isPending}
            onClick={onCancel}
          >
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
};
