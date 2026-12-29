import { useRef, useState } from 'react';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Form, Input } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';
import { formatPrice } from '@/utils/format';
import { randomId } from '@/utils/random-id';

import { useCreatePayout, useSellerBalance } from '../api/payouts';

const MIN_AMOUNT = 10_000;

export const PayoutForm = () => {
  const available = useSellerBalance().data?.available ?? 0;
  const createPayout = useCreatePayout();
  const addNotification = useNotifications((s) => s.addNotification);
  const [formKey, setFormKey] = useState(0);
  const last = useRef({ values: '', id: '' });

  if (available < MIN_AMOUNT) {
    return (
      <p className="rounded border bg-card p-4 text-sm text-muted-foreground">
        You can pay out {formatPrice(MIN_AMOUNT)} or more.
      </p>
    );
  }

  const schema = z.object({
    amount: z.coerce
      .number<number | string>()
      .int()
      .min(MIN_AMOUNT, `At least ${formatPrice(MIN_AMOUNT)}`)
      .max(available, `At most ${formatPrice(available)}`),
    bank_name: z.string().trim().min(1, 'Required').max(100),
    account_number: z
      .string()
      .trim()
      .regex(/^\d{5,20}$/, 'Use 5 to 20 digits'),
    account_name: z.string().trim().min(1, 'Required').max(100),
  });

  return (
    <div className="rounded border bg-card p-4">
      <h2 className="mb-3 font-semibold">Pay out to your bank</h2>
      <Form
        key={formKey}
        schema={schema}
        onSubmit={(body) => {
          // The reason the same values keep the same ID is because a second try after a lost answer must not pay out twice.
          const values = JSON.stringify(body);
          if (last.current.values !== values)
            last.current = { values, id: randomId() };
          createPayout.mutate(
            { ...body, request_id: last.current.id },
            {
              onSuccess: () => {
                last.current = { values: '', id: '' };
                setFormKey((key) => key + 1);
                addNotification({ type: 'success', title: 'Payout made' });
              },
            },
          );
        }}
      >
        {({ register, formState }) => (
          <>
            <Input
              label="Amount"
              type="number"
              registration={register('amount')}
              error={formState.errors['amount']}
            />
            <Input
              label="Bank"
              registration={register('bank_name')}
              error={formState.errors['bank_name']}
            />
            <Input
              label="Account number"
              inputMode="numeric"
              autoComplete="off"
              registration={register('account_number')}
              error={formState.errors['account_number']}
            />
            <Input
              label="Account holder"
              registration={register('account_name')}
              error={formState.errors['account_name']}
            />
            <Button type="submit" isLoading={createPayout.isPending}>
              Pay out
            </Button>
          </>
        )}
      </Form>
    </div>
  );
};
