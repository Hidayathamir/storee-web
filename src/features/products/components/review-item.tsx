import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Form, Textarea } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';
import { PhotoLink } from '@/components/ui/photo-link';
import { paths } from '@/config/paths';
import { PeerAvatar, peerName } from '@/features/chat/components/peer-avatar';
import { useUser } from '@/lib/auth';
import { ProductReview } from '@/types/api';
import { confirmDelete } from '@/utils/confirm-delete';
import { formatDay } from '@/utils/format';

import { useDeleteReview, useReplyToReview } from '../api/reviews';

import { ReviewForm } from './review-form';
import { RatingStars } from './review-summary';

const replySchema = z.object({
  text: z.string().trim().min(1, 'Required').max(2000),
});

const ReplyForm = ({
  review,
  onDone,
}: {
  review: ProductReview;
  onDone: () => void;
}) => {
  const reply = useReplyToReview();
  const notify = useNotifications((s) => s.addNotification);
  const isSending = useRef(false);
  return (
    <Form
      schema={replySchema}
      options={{ defaultValues: { text: review.seller_reply } }}
      onSubmit={({ text }) => {
        if (isSending.current) return;
        isSending.current = true;
        reply.mutate(
          { productId: review.product_id, reviewId: review.id, text },
          {
            onSettled: () => {
              isSending.current = false;
            },
            onSuccess: () => {
              notify({ type: 'success', title: 'Reply saved' });
              onDone();
            },
          },
        );
      }}
    >
      {({ register, formState }) => (
        <>
          <Textarea
            label="Your reply (everybody can see it)"
            registration={register('text')}
            error={formState.errors['text']}
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm" isLoading={reply.isPending}>
              Send reply
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={onDone}>
              Cancel
            </Button>
          </div>
        </>
      )}
    </Form>
  );
};

type ReviewItemProps = { review: ProductReview; isSeller: boolean };

export const ReviewItem = ({ review, isSeller }: ReviewItemProps) => {
  const user = useUser().data;
  const remove = useDeleteReview();
  const [open, setOpen] = useState<'edit' | 'reply'>();
  const isAuthor = user?.id === review.user_id;
  const author = { ...review.author, id: review.user_id, username: '' };

  if (open === 'edit')
    return (
      <li>
        <ReviewForm
          productId={review.product_id}
          review={review}
          onDone={() => setOpen(undefined)}
          onCancel={() => setOpen(undefined)}
        />
      </li>
    );

  return (
    <li className="space-y-2 rounded-lg border bg-card p-4 text-sm">
      {review.product_name && (
        <Link
          to={paths.product.getHref(review.product_id)}
          className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4 hover:no-underline"
        >
          {review.product_name}
        </Link>
      )}
      <div className="flex items-center gap-3">
        <PeerAvatar peer={author} />
        <div className="min-w-0">
          <p className="break-words font-medium">{peerName(author)}</p>
          <p className="flex flex-wrap items-center gap-x-2 text-muted-foreground">
            <RatingStars rating={review.rating} />
            <span className="sr-only">{review.rating}/5</span>
            {formatDay(review.created_at)}
          </p>
        </div>
      </div>
      {review.review_text && (
        <p className="whitespace-pre-line break-words">{review.review_text}</p>
      )}
      {review.photos.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {review.photos.map((photo, i) => (
            <PhotoLink
              key={photo.id}
              src={photo.url}
              title={`Photo ${i + 1} of ${review.photos.length}`}
              label={`Open photo ${i + 1} of ${review.photos.length}`}
            >
              <img
                src={photo.url}
                alt=""
                loading="lazy"
                decoding="async"
                className="size-28 rounded-md border object-cover sm:size-40"
              />
            </PhotoLink>
          ))}
        </div>
      )}
      {open === 'reply' ? (
        <ReplyForm review={review} onDone={() => setOpen(undefined)} />
      ) : (
        review.seller_reply && (
          <div className="rounded bg-muted p-3">
            <p className="font-medium">Reply from the seller</p>
            <p className="whitespace-pre-line break-words">
              {review.seller_reply}
            </p>
          </div>
        )
      )}
      {!open && (isAuthor || isSeller || user?.is_admin) && (
        <div className="flex gap-2">
          {isAuthor && (
            <Button size="sm" variant="outline" onClick={() => setOpen('edit')}>
              Edit
            </Button>
          )}
          {isSeller && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setOpen('reply')}
            >
              {review.seller_reply ? 'Change reply' : 'Reply'}
            </Button>
          )}
          {(isAuthor || user?.is_admin) && (
            <Button
              size="sm"
              variant="danger"
              isLoading={remove.isPending}
              onClick={confirmDelete(() =>
                remove.mutate({
                  productId: review.product_id,
                  reviewId: review.id,
                }),
              )}
            >
              Delete
            </Button>
          )}
        </div>
      )}
    </li>
  );
};
