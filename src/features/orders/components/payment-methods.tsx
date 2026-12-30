import { CreditCard, Landmark } from 'lucide-react';

import { cn } from '@/utils/cn';

const METHODS = [
  { value: 'mock_card', name: 'Card', icon: CreditCard },
  { value: 'mock_bank', name: 'Bank transfer', icon: Landmark },
];
export const DEFAULT_PAYMENT_METHOD = METHODS[0].value;

type PaymentMethodsProps = {
  value: string;
  onChange: (value: string) => void;
};

export const PaymentMethods = ({ value, onChange }: PaymentMethodsProps) => (
  <fieldset>
    <legend className="sr-only">Payment method</legend>
    <div className="grid gap-2 sm:grid-cols-2">
      {METHODS.map(({ value: method, name, icon: Icon }) => (
        <label
          key={method}
          className={cn(
            'flex min-h-11 cursor-pointer items-center gap-3 rounded border p-3 text-sm',
            value === method && 'border-primary bg-accent',
          )}
        >
          <input
            type="radio"
            name="payment-method"
            checked={value === method}
            onChange={() => onChange(method)}
            className="size-5 accent-primary"
          />
          <Icon className="size-5 text-muted-foreground" aria-hidden="true" />
          {name}
        </label>
      ))}
    </div>
    <p className="mt-2 text-xs text-muted-foreground">
      This is a test payment. No real money moves.
    </p>
  </fieldset>
);
