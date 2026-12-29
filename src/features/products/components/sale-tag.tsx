import { cn } from '@/utils/cn';

type SaleTagProps = { percent: number; className?: string };

export const SaleTag = ({ percent, className }: SaleTagProps) => (
  <span
    className={cn(
      'inline-flex h-7 w-fit items-center gap-1.5 bg-buy pl-3 pr-2.5 font-display text-sm font-semibold text-buy-foreground [clip-path:polygon(0_50%,0.625rem_0,100%_0,100%_100%,0.625rem_100%)]',
      className,
    )}
  >
    <span
      aria-hidden="true"
      className="size-1.5 shrink-0 rounded-full bg-buy-foreground"
    />
    -{percent}%
  </span>
);
