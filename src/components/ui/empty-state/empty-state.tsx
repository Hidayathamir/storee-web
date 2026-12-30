import { Inbox } from 'lucide-react';
import * as React from 'react';

import { cn } from '@/utils/cn';

const TONES = {
  neutral: 'bg-muted text-muted-foreground',
  good: 'bg-green-100 text-green-900',
  bad: 'bg-red-100 text-red-900',
};

type EmptyStateProps = {
  icon?: React.ElementType;
  tone?: keyof typeof TONES;
  role?: 'status' | 'alert';
  className?: string;
  title: string;
  hint?: string;
  // The reason the next step is a child is because it can be a link to a page or a button on this page.
  children?: React.ReactNode;
};

export const EmptyState = ({
  icon: Icon = Inbox,
  tone = 'neutral',
  role,
  className,
  title,
  hint,
  children,
}: EmptyStateProps) => (
  <div
    role={role}
    className={cn(
      'flex flex-col items-center rounded-lg border bg-card px-4 py-10 text-center',
      className,
    )}
  >
    <span
      aria-hidden="true"
      className={cn(
        'mb-3 flex size-14 items-center justify-center rounded-full',
        TONES[tone],
      )}
    >
      <Icon className="size-7" />
    </span>
    <p className="font-display text-lg font-semibold">{title}</p>
    {hint && (
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{hint}</p>
    )}
    {children && <div className="mt-4">{children}</div>}
  </div>
);
