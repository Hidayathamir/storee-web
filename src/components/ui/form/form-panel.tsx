import * as React from 'react';

import { cn } from '@/utils/cn';

import { Button } from '../button';

type FormPanelProps = {
  title: string;
  openLabel: string;
  children: React.ReactNode;
};

// The reason the form is closed on a phone is because the list below it is what the user comes for, and a long form hides it.
export const FormPanel = ({ title, openLabel, children }: FormPanelProps) => {
  const [open, setOpen] = React.useState(false);
  const id = React.useId();
  return (
    <section className="h-fit min-w-0">
      <Button
        className="w-full lg:hidden"
        variant={open ? 'outline' : 'default'}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        {open ? 'Close form' : openLabel}
      </Button>
      <div
        id={id}
        className={cn(
          'mt-3 rounded border bg-card p-4 lg:mt-0 lg:block',
          !open && 'hidden',
        )}
      >
        <h2 className="mb-3 font-semibold">{title}</h2>
        {children}
      </div>
    </section>
  );
};
