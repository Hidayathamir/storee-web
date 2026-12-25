import { cn } from '@/utils/cn';

export const Skeleton = ({ className }: { className?: string }) => (
  <div
    aria-hidden="true"
    className={cn(
      'animate-pulse rounded-md bg-muted motion-reduce:animate-none',
      className,
    )}
  />
);
