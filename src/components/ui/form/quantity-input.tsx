import { Minus, Plus } from 'lucide-react';
import * as React from 'react';

type QuantityInputProps = {
  id?: string;
  label?: string;
  value: number;
  max?: number;
  disabled?: boolean;
  onChange: (value: number) => void;
};

const stepButton =
  'inline-flex size-11 shrink-0 items-center justify-center hover:bg-accent disabled:pointer-events-none disabled:opacity-40';

export const QuantityInput = ({
  id,
  label,
  value,
  max,
  disabled,
  onChange,
}: QuantityInputProps) => {
  // The reason the text is separate from the value is because a buyer must be able to empty the box before they type a new number.
  const [text, setText] = React.useState<string>();
  const commit = (next: number) => {
    const whole = Math.max(1, Math.floor(next) || 1);
    const allowed = max ? Math.min(whole, max) : whole;
    setText(undefined);
    if (allowed !== value) onChange(allowed);
  };
  return (
    <div className="inline-flex w-fit items-center overflow-hidden rounded-md border bg-card">
      <button
        type="button"
        aria-label="One less"
        className={stepButton}
        disabled={disabled || value <= 1}
        onClick={() => commit(value - 1)}
      >
        <Minus className="size-4" aria-hidden="true" />
      </button>
      <input
        id={id}
        aria-label={label}
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        disabled={disabled}
        value={text ?? value}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => text !== undefined && commit(Number(text))}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && text !== undefined) commit(Number(text));
        }}
        className="h-11 w-12 border-x bg-card text-center text-sm font-medium [appearance:textfield] disabled:opacity-50 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button
        type="button"
        aria-label="One more"
        className={stepButton}
        disabled={disabled || (max !== undefined && value >= max)}
        onClick={() => commit(value + 1)}
      >
        <Plus className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
};
