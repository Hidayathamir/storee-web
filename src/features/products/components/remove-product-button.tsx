import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { ActionDialog } from '@/components/ui/dialog/action-dialog';
import { Textarea } from '@/components/ui/form';

import { useRemoveProduct, useRestoreProduct } from '../api/product-reports';

const schema = z.object({
  reason: z.string().trim().min(1, 'Required').max(500),
});

type RemoveProductButtonProps = {
  productId: number;
  name: string;
  status: string;
};

export const RemoveProductButton = ({
  productId,
  name,
  status,
}: RemoveProductButtonProps) => {
  const remove = useRemoveProduct();
  const restore = useRestoreProduct();
  if (status === 'removed')
    return (
      <Button
        size="sm"
        variant="outline"
        isLoading={restore.isPending}
        onClick={() => restore.mutate(productId)}
      >
        Put back for sale
      </Button>
    );
  if (status === 'deleted') return null;
  return (
    <ActionDialog
      label="Remove product"
      title={`Remove ${name}?`}
      description="Nobody can buy it any more. Paid orders go on. All open reports about it are closed."
      submitLabel="Remove"
      variant="destructive"
      schema={schema}
      success={{ title: 'Product removed', message: 'The seller knows why.' }}
      onSubmit={({ reason }) => remove.mutateAsync({ productId, reason })}
    >
      {({ register, formState }) => (
        <Textarea
          label="Reason (the seller sees it)"
          registration={register('reason')}
          error={formState.errors.reason}
        />
      )}
    </ActionDialog>
  );
};
