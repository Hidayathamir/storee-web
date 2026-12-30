import { Check } from 'lucide-react';

import { cn } from '@/utils/cn';

type StepsProps = {
  label: string;
  steps: { name: string; icon: React.ElementType }[];
  // The reason a value past the last step is allowed is because it means that all steps are done.
  current: number;
  // The reason some steps show the last finished one is because a paid order is not shipped yet, and a highlighted next step looks like it is.
  showReached?: boolean;
};

export const Steps = ({
  label,
  steps,
  current,
  showReached = false,
}: StepsProps) => (
  <ol aria-label={label} className="flex">
    {steps.map(({ name, icon: Icon }, i) => {
      const isDone = i < current;
      const isCurrent = i === (showReached ? current - 1 : current);
      return (
        <li
          key={name}
          aria-current={isCurrent ? 'step' : undefined}
          className="relative flex flex-1 flex-col items-center gap-2 text-center text-sm"
        >
          {i > 0 && (
            <span
              aria-hidden="true"
              className={cn(
                'absolute right-1/2 top-5 h-0.5 w-full -translate-y-1/2',
                i < current || (!showReached && i === current)
                  ? 'bg-primary'
                  : 'bg-border',
              )}
            />
          )}
          <span
            aria-hidden="true"
            className={cn(
              'relative z-[1] flex size-10 items-center justify-center rounded-full border-2',
              isDone && 'border-primary bg-primary text-primary-foreground',
              isCurrent && !isDone && 'border-primary bg-card text-primary',
              !isDone &&
                !isCurrent &&
                'border-border bg-card text-muted-foreground',
            )}
          >
            {isDone ? (
              <Check className="size-5" />
            ) : (
              <Icon className="size-5" />
            )}
          </span>
          <span
            className={cn(
              isCurrent && 'font-semibold',
              !isDone && !isCurrent && 'text-muted-foreground',
            )}
          >
            {isDone && <span className="sr-only">Done: </span>}
            {name}
          </span>
        </li>
      );
    })}
  </ol>
);
