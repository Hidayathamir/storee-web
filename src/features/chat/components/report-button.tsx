import { z } from 'zod';

import { ActionDialog } from '@/components/ui/dialog/action-dialog';
import { Select, Textarea } from '@/components/ui/form';

import { REPORT_REASONS, useReportChat } from '../api/chat-reports';

const schema = z.object({
  reason: z.string().min(1, 'Required'),
  note: z.string().trim().max(1000),
});

type ReportButtonProps = { peerId: number; name: string };

export const ReportButton = ({ peerId, name }: ReportButtonProps) => {
  const report = useReportChat();
  return (
    <ActionDialog
      label="Report"
      title={`Report ${name}`}
      description="An admin will see the last 50 messages and photos of this chat."
      submitLabel="Send report"
      schema={schema}
      success={{ title: 'Report sent', message: 'An admin will read it.' }}
      onSubmit={(values) => report.mutateAsync({ peerId, ...values })}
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
            error={formState.errors.reason}
          />
          <Textarea
            label="What happened? (optional)"
            registration={register('note')}
            error={formState.errors.note}
          />
        </>
      )}
    </ActionDialog>
  );
};
