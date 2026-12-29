import { useRef, useState } from 'react';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Form, Textarea } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';

import { useBanUser } from '../api/bans';

const schema = z.object({
  reason: z.string().trim().min(1, 'Required').max(500),
});

type BanButtonProps = { userId: number; name: string; label: string };

export const BanButton = ({ userId, name, label }: BanButtonProps) => {
  const ban = useBanUser();
  const [open, setOpen] = useState(false);
  // The reason this is a ref is because a fast second click comes before the next render, and its error would hide the success.
  const isSending = useRef(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="destructive">
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ban {name}?</DialogTitle>
          <DialogDescription>
            The user is signed out and cannot log in. Their products are hidden,
            and paid orders that are not shipped are cancelled and refunded.
          </DialogDescription>
        </DialogHeader>
        <Form
          schema={schema}
          onSubmit={({ reason }) => {
            if (isSending.current) return;
            isSending.current = true;
            ban.mutate(
              { userId, reason },
              {
                onSettled: () => {
                  isSending.current = false;
                },
                onSuccess: () => {
                  setOpen(false);
                  useNotifications.getState().addNotification({
                    type: 'success',
                    title: 'User banned',
                    message: `${name} cannot log in any more.`,
                  });
                },
              },
            );
          }}
        >
          {({ register, formState }) => (
            <>
              <Textarea
                label="Reason (the user sees it)"
                registration={register('reason')}
                error={formState.errors['reason']}
              />
              <Button
                type="submit"
                variant="destructive"
                isLoading={ban.isPending}
              >
                Ban user
              </Button>
            </>
          )}
        </Form>
      </DialogContent>
    </Dialog>
  );
};
