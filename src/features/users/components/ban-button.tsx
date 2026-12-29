import { z } from 'zod';

import { ActionDialog } from '@/components/ui/dialog/action-dialog';
import { Textarea } from '@/components/ui/form';

import { useBanUser } from '../api/bans';

const schema = z.object({
  reason: z.string().trim().min(1, 'Required').max(500),
});

type BanButtonProps = { userId: number; name: string; label: string };

export const BanButton = ({ userId, name, label }: BanButtonProps) => {
  const ban = useBanUser();
  return (
    <ActionDialog
      label={label}
      title={`Ban ${name}?`}
      description="The user is signed out and cannot log in. Their products are hidden, and paid orders that are not shipped are cancelled and refunded."
      submitLabel="Ban user"
      variant="destructive"
      schema={schema}
      success={{
        title: 'User banned',
        message: `${name} cannot log in any more.`,
      }}
      onSubmit={({ reason }) => ban.mutateAsync({ userId, reason })}
    >
      {({ register, formState }) => (
        <Textarea
          label="Reason (the user sees it)"
          registration={register('reason')}
          error={formState.errors.reason}
        />
      )}
    </ActionDialog>
  );
};
