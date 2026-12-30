import { useState } from 'react';
import type { FieldError } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { ConfirmationDialog } from '@/components/ui/dialog';
import { ActionDialog } from '@/components/ui/dialog/action-dialog';
import { Form, Input, Select, Textarea } from '@/components/ui/form';
import { Order } from '@/types/api';
import { formatDate } from '@/utils/format';

import { ReturnAction, useChangeReturn } from '../api/orders';
import { MAX_RETURN_PHOTOS, useSendReturn } from '../api/return-photos';

import { ReturnPhotos } from './return-photos';

const REASONS = [
  { value: 'not_received', label: 'I did not receive it' },
  { value: 'damaged', label: 'It is damaged' },
  { value: 'wrong_item', label: 'It is the wrong item' },
  { value: 'not_as_described', label: 'It is not as described' },
  { value: 'other', label: 'Other' },
];

const DECISIONS = {
  '': '',
  approved: 'Approved. The buyer got a refund.',
  rejected: 'Rejected by Storee. The seller got the money.',
  withdrawn: 'Ended, because the buyer confirmed the receipt.',
};

const requestSchema = z.object({
  reason: z.string().min(1, 'Required'),
  detail: z.string().max(1000),
  photos: z
    .custom<FileList>()
    .optional()
    .refine((files) => (files?.length ?? 0) <= MAX_RETURN_PHOTOS, {
      message: `Choose at most ${MAX_RETURN_PHOTOS} photos`,
    }),
});
const disputeSchema = z.object({
  note: z.string().trim().min(1, 'Required').max(1000),
});

const decisionSchema = z.object({
  note: z.string().trim().min(1, 'Required').max(1000),
});

const DECISION_BUTTONS = [
  {
    step: 'approve',
    label: 'Approve refund',
    title: 'Refund the buyer?',
    description: 'The buyer gets all the money back. You cannot undo this.',
    success: 'The buyer gets the money back',
  },
  {
    step: 'reject',
    label: 'Reject return',
    title: 'Pay the seller?',
    description:
      'The order is completed and the seller gets the money. You cannot undo this.',
    success: 'The seller gets the money',
  },
] as const;

type JudgeProps = {
  onDecide: (action: ReturnAction) => Promise<unknown>;
  canReject: boolean;
};

const Judge = ({ onDecide, canReject }: JudgeProps) =>
  DECISION_BUTTONS.filter(({ step }) => step === 'approve' || canReject).map(
    ({ step, label, title, description, success }) => (
      <ActionDialog
        key={step}
        label={label}
        title={title}
        description={description}
        submitLabel={label}
        triggerVariant={step === 'approve' ? 'default' : 'outline'}
        schema={decisionSchema}
        success={{ title: success }}
        onSubmit={({ note }) => onDecide({ step, note })}
      >
        {({ register, formState }) => (
          <Textarea
            label="Reason (the buyer and the seller see it)"
            registration={register('note')}
            error={formState.errors.note}
          />
        )}
      </ActionDialog>
    ),
  );

type OrderReturnProps = {
  order: Order;
  isBuyer: boolean;
  isSeller: boolean;
  isAdmin: boolean;
};

export const OrderReturn = ({
  order,
  isBuyer,
  isSeller,
  isAdmin,
}: OrderReturnProps) => {
  const change = useChangeReturn(order.id);
  const send = useSendReturn(order.id);
  const [open, setOpen] = useState(false);
  const request = order.return_request;

  if (!request) {
    if (!isBuyer || order.status !== 'shipped') return null;
    if (!open)
      return (
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          Return and refund
        </Button>
      );
    return (
      <section className="rounded border bg-card p-4">
        <h2 className="font-semibold">Return and refund</h2>
        <Form
          schema={requestSchema}
          onSubmit={({ photos, ...request }) =>
            send.mutate({ request, photos: [...(photos ?? [])] })
          }
        >
          {({ register, formState }) => (
            <>
              <Select
                label="Reason"
                options={[{ value: '', label: 'Choose a reason' }, ...REASONS]}
                registration={register('reason')}
                error={formState.errors['reason']}
              />
              <Textarea
                label="What is wrong?"
                registration={register('detail')}
                error={formState.errors['detail']}
              />
              <Input
                type="file"
                accept="image/*"
                multiple
                label="Photos of the problem (at most 5)"
                hint="Only you, the seller and Storee can see them."
                registration={register('photos')}
                error={formState.errors['photos'] as FieldError}
              />
              <Button type="submit" size="sm" isLoading={send.isPending}>
                Send request
              </Button>
            </>
          )}
        </Form>
      </section>
    );
  }

  const isRequested = order.status === 'return_requested';
  const isDisputed = order.status === 'return_disputed';
  // The reason an admin who is a party cannot decide is because the backend refuses it.
  const isJudge = isAdmin && !isBuyer && !isSeller;
  const canApprove = (isRequested || isDisputed) && (isSeller || isJudge);

  return (
    <section className="rounded border bg-card p-4 text-sm">
      <h2 className="font-semibold">Return request</h2>
      <p className="mt-1">
        {REASONS.find((r) => r.value === request.reason)?.label ??
          request.reason}
      </p>
      {request.detail && (
        <p className="whitespace-pre-wrap">Buyer: {request.detail}</p>
      )}
      <ReturnPhotos
        orderId={order.id}
        ids={request.photo_ids}
        canAdd={isBuyer && (isRequested || isDisputed)}
      />
      {request.seller_note && (
        <p className="whitespace-pre-wrap">Seller: {request.seller_note}</p>
      )}
      {request.admin_note && (
        <p className="whitespace-pre-wrap">Storee: {request.admin_note}</p>
      )}
      {request.decision && (
        <p className="mt-1 font-medium">{DECISIONS[request.decision]}</p>
      )}
      {isRequested && (
        <p className="mt-1 text-muted-foreground">
          The seller must answer before {formatDate(order.expires_at)}, or the
          buyer gets a refund.
        </p>
      )}
      {isDisputed && (
        <p className="mt-1 text-muted-foreground">
          {request.seller_note
            ? 'The seller does not agree. Storee decides.'
            : 'Storee decides.'}
        </p>
      )}
      {canApprove && (
        <div className="my-3 flex flex-wrap gap-2">
          {isJudge ? (
            <Judge onDecide={change.mutateAsync} canReject={isDisputed} />
          ) : (
            <ConfirmationDialog
              title="Refund the buyer?"
              body="The buyer gets all the money back. You cannot undo this."
              cancelButtonText="Not yet"
              isDone={change.isSuccess}
              triggerButton={<Button size="sm">Approve refund</Button>}
              confirmButton={
                <Button
                  isLoading={change.isPending}
                  onClick={() => change.mutate({ step: 'approve' })}
                >
                  Yes, refund
                </Button>
              }
            />
          )}
          {isRequested && isSeller && !open && (
            <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
              Dispute
            </Button>
          )}
        </div>
      )}
      {isRequested && isSeller && open && (
        <Form
          schema={disputeSchema}
          onSubmit={(v) => change.mutate({ step: 'dispute', note: v.note })}
        >
          {({ register, formState }) => (
            <>
              <Textarea
                label="Why do you not agree?"
                registration={register('note')}
                error={formState.errors['note']}
              />
              <Button type="submit" size="sm" isLoading={change.isPending}>
                Send dispute
              </Button>
            </>
          )}
        </Form>
      )}
    </section>
  );
};
