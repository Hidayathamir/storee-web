import { cn } from '@/utils/cn';

const TONES = {
  good: 'bg-green-100 text-green-900',
  busy: 'bg-sky-100 text-sky-900',
  wait: 'bg-amber-100 text-amber-900',
  bad: 'bg-red-100 text-red-900',
  quiet: 'bg-muted text-muted-foreground',
};
export type StatusTone = keyof typeof TONES;

type StatusBadgeProps = { tone: StatusTone; children: React.ReactNode };

export const StatusBadge = ({ tone, children }: StatusBadgeProps) => (
  <span
    className={cn(
      'inline-flex w-fit shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium',
      TONES[tone],
    )}
  >
    {children}
  </span>
);
