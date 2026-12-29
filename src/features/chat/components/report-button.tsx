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
import { Form, Select, Textarea } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';

import { REPORT_REASONS, useReportChat } from '../api/chat-reports';

const schema = z.object({
  reason: z.string().min(1, 'Required'),
  note: z.string().trim().max(1000),
});

type ReportButtonProps = { peerId: number; name: string };

export const ReportButton = ({ peerId, name }: ReportButtonProps) => {
  const report = useReportChat();
  const [open, setOpen] = useState(false);
  // The reason this is a ref is because a fast second click comes before the next render, and its error would hide the success.
  const isSending = useRef(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          Report
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Report {name}</DialogTitle>
          <DialogDescription>
            An admin will see the last 50 messages and photos of this chat.
          </DialogDescription>
        </DialogHeader>
        <Form
          schema={schema}
          onSubmit={(values) => {
            if (isSending.current) return;
            isSending.current = true;
            report.mutate(
              { peerId, ...values },
              {
                onSettled: () => {
                  isSending.current = false;
                },
                onSuccess: () => {
                  setOpen(false);
                  useNotifications.getState().addNotification({
                    type: 'success',
                    title: 'Report sent',
                    message: 'An admin will read it.',
                  });
                },
              },
            );
          }}
        >
          {({ register, formState }) => (
            <>
              <Select
                label="Reason"
                options={[
                  { value: '', label: 'Choose a reason' },
                  ...REPORT_REASONS,
                ]}
                registration={register('reason')}
                error={formState.errors['reason']}
              />
              <Textarea
                label="What happened? (optional)"
                registration={register('note')}
                error={formState.errors['note']}
              />
              <Button type="submit" isLoading={report.isPending}>
                Send report
              </Button>
            </>
          )}
        </Form>
      </DialogContent>
    </Dialog>
  );
};
