import * as React from 'react';
import { UseFormRegisterReturn } from 'react-hook-form';

import { cn } from '@/utils/cn';

import { FieldWrapper, FieldWrapperPassThroughProps } from './field-wrapper';

type Option = {
  label: React.ReactNode;
  value: string | number | string[];
  disabled?: boolean;
};

type SelectFieldProps = FieldWrapperPassThroughProps & {
  options: Option[];
  className?: string;
  defaultValue?: string;
  registration: Partial<UseFormRegisterReturn>;
};

export const Select = (props: SelectFieldProps) => {
  const { label, options, error, hint, className, defaultValue, registration } =
    props;
  return (
    <FieldWrapper label={label} error={error} hint={hint}>
      <select
        className={cn(
          'mt-1 block min-h-11 w-full rounded-md border border-input bg-card py-2 pl-3 pr-10 text-base focus:border-primary focus:outline-none focus:ring-ring sm:text-sm',
          className,
        )}
        defaultValue={defaultValue}
        {...registration}
      >
        {options.map(({ label, value, disabled }) => (
          <option key={value.toString()} value={value} disabled={disabled}>
            {label}
          </option>
        ))}
      </select>
    </FieldWrapper>
  );
};
