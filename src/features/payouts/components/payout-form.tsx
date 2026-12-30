import { useRef, useState } from 'react';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Form, Input } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';
import { formatPrice } from '@/utils/format';
import { randomId } from '@/utils/random-id';

import { useCreatePayout, usePayouts, useSellerBalance } from '../api/payouts';

const MIN_AMOUNT = 10_000;
const ACCOUNT = {
  bank_name: z.string().trim().min(1, 'Required').max(100),
  account_number: z
    .string()
    .trim()
    .regex(/^\d{5,20}$/, 'Use 5 to 20 digits'),
  account_name: z.string().trim().min(1, 'Required').max(100),
};
type PayoutValues =
  | { amount: number; from_payout_id: number }
  | {
      amount: number;
      bank_name: string;
      account_number: string;
      account_name: string;
    };

export const PayoutForm = () => {
  const available = useSellerBalance().data?.available ?? 0;
  const createPayout = useCreatePayout();
  const addNotification = useNotifications((s) => s.addNotification);
  const [formKey, setFormKey] = useState(0);
  const last = useRef({ values: '', id: '' });
  const payouts = usePayouts();
  const [isOther, setIsOther] = useState(false);
  const used = isOther ? undefined : payouts.data?.pages[0]?.items[0];

  if (payouts.isLoading) return null;
  if (available < MIN_AMOUNT) {
    return (
      <p className="rounded border bg-card p-4 text-sm text-muted-foreground">
        You can pay out {formatPrice(MIN_AMOUNT)} or more.
      </p>
    );
  }

  const amount = z.coerce
    .number<number | string>()
    .int()
    .min(MIN_AMOUNT, `At least ${formatPrice(MIN_AMOUNT)}`)
    .max(available, `At most ${formatPrice(available)}`);

  const pay = (values: PayoutValues) => {
    // The reason the same values keep the same ID is because a second try after a lost answer must not pay out twice.
    const text = JSON.stringify(values);
    if (last.current.values !== text)
      last.current = { values: text, id: randomId() };
    createPayout.mutate(
      { ...values, request_id: last.current.id },
      {
        onSuccess: () => {
          last.current = { values: '', id: '' };
          setIsOther(false);
          setFormKey((key) => key + 1);
          addNotification({ type: 'success', title: 'Payout made' });
        },
      },
    );
  };
  const options = { defaultValues: { amount: available } };
  const amountHint = `You can pay out ${formatPrice(available)}.`;

  return (
    <div className="rounded border bg-card p-4">
      <h2 className="mb-3 font-semibold">Pay out to your bank</h2>
      {used ? (
        <Form
          key={`used-${formKey}`}
          schema={z.object({ amount })}
          options={options}
          onSubmit={(values) => pay({ ...values, from_payout_id: used.id })}
        >
          {({ register, formState }) => (
            <>
              <Input
                label="Amount"
                type="number"
                hint={amountHint}
                registration={register('amount')}
                error={formState.errors['amount']}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm">
                <p>
                  <span className="font-medium">
                    {used.bank_name} ••••{used.account_ending}
                  </span>
                  <br />
                  <span className="text-muted-foreground">
                    {used.account_name}
                  </span>
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setIsOther(true)}
                >
                  Use another account
                </Button>
              </div>
              <Button type="submit" isLoading={createPayout.isPending}>
                Pay out
              </Button>
            </>
          )}
        </Form>
      ) : (
        <Form
          key={formKey}
          schema={z.object({ amount, ...ACCOUNT })}
          options={options}
          onSubmit={pay}
        >
          {({ register, formState }) => (
            <>
              <Input
                label="Amount"
                type="number"
                hint={amountHint}
                registration={register('amount')}
                error={formState.errors['amount']}
              />
              <Input
                label="Bank"
                placeholder="BCA, BNI, BRI, Mandiri"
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
      )}
    </div>
  );
};
