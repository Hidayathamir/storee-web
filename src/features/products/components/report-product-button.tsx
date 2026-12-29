import { z } from 'zod';

import { ActionDialog } from '@/components/ui/dialog/action-dialog';
import { Select, Textarea } from '@/components/ui/form';

import {
  PRODUCT_REPORT_REASONS,
  useReportProduct,
} from '../api/product-reports';

const schema = z.object({
  reason: z.string().min(1, 'Required'),
  note: z.string().trim().max(1000),
});

type ReportProductButtonProps = { productId: number; name: string };

export const ReportProductButton = ({
  productId,
  name,
}: ReportProductButtonProps) => {
  const report = useReportProduct();
  return (
    <ActionDialog
      label="Report product"
      triggerVariant="link"
      title={`Report ${name}`}
      description="An admin checks the product. The seller does not see who reported it."
      submitLabel="Send report"
      schema={schema}
      success={{ title: 'Report sent', message: 'An admin will read it.' }}
      onSubmit={(values) => report.mutateAsync({ productId, ...values })}
    >
      {({ register, formState }) => (
        <>
          <Select
            label="Reason"
            options={[
              { value: '', label: 'Choose a reason' },
              ...PRODUCT_REPORT_REASONS,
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
