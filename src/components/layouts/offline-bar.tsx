import { WifiOff } from 'lucide-react';

import { useOnline } from '@/hooks/use-online';

export const OfflineBar = () => {
  if (useOnline()) return null;
  return (
    <p
      role="status"
      className="sticky top-0 z-[60] flex items-center justify-center gap-2 bg-destructive px-4 py-1 text-sm font-medium text-destructive-foreground"
    >
      <WifiOff className="size-4" aria-hidden="true" />
      No internet connection
    </p>
  );
};
