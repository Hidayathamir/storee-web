import { type ChangeHandler } from 'react-hook-form';

import { groupDigits } from '@/utils/money';

import { Input, type InputProps } from './input';

const countDigits = (text: string) => text.replace(/\D/g, '').length;

// The reason the cursor is placed by digits is because the dots move while the user types in the middle of a number.
export const groupField = (field: HTMLInputElement) => {
  const { value, selectionEnd } = field;
  const grouped = groupDigits(value);
  if (grouped === value) return;
  const after = countDigits(value.slice(selectionEnd ?? value.length));
  field.value = grouped;
  let position = grouped.length;
  while (countDigits(grouped.slice(position)) < after) position -= 1;
  if (field === document.activeElement)
    field.setSelectionRange(position, position);
};

// The reason this is not a number field is because a browser refuses "25.500", the normal way to write this price in Indonesia.
export const MoneyInput = ({ registration, ...props }: InputProps) => {
  const onChange: ChangeHandler = (event) => {
    groupField(event.target);
    return registration.onChange?.(event) ?? Promise.resolve();
  };
  return (
    <Input
      {...props}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      registration={{
        ...registration,
        onChange,
        ref: (field: HTMLInputElement | null) => {
          registration.ref?.(field);
          if (field) groupField(field);
        },
      }}
    />
  );
};
