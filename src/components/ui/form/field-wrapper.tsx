import * as React from 'react';
import { type FieldError } from 'react-hook-form';

import { Error } from './error';
import { Label } from './label';

type FieldWrapperProps = {
  label?: string;
  className?: string;
  children: React.ReactNode;
  error?: FieldError | undefined;
  hint?: string;
  htmlFor?: string;
};

export type FieldWrapperPassThroughProps = Omit<
  FieldWrapperProps,
  'className' | 'children'
>;

export const FieldWrapper = (props: FieldWrapperProps) => {
  const { label, error, hint, children, htmlFor } = props;
  const autoId = React.useId();
  const labelId = htmlFor ?? autoId;
  // The reason the label is linked by id is because wrapping a div around the control breaks implicit label association, so screen readers get no accessible name.
  const control = React.Children.only(children) as React.ReactElement<{
    id?: string;
  }>;
  const childWithId = control.props.id
    ? control
    : React.cloneElement(control, { id: labelId });
  return (
    <div>
      <Label htmlFor={labelId}>
        {label}
        <div className="mt-1">{childWithId}</div>
      </Label>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      <Error errorMessage={error?.message} />
    </div>
  );
};
