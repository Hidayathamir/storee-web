import { WifiOff } from 'lucide-react';
import { ComponentType, useEffect, useRef, useState } from 'react';

import { Button } from '../ui/button';
import { EmptyState } from '../ui/empty-state';

type Load = () => Promise<{ Component?: ComponentType | null }>;

export const PageLoad = ({ load }: { load: Load }) => {
  const [Page, setPage] = useState<ComponentType>();
  const [isTrying, setIsTrying] = useState(false);
  const tryAgain = useRef(async () => {
    setIsTrying(true);
    try {
      const { Component } = await load();
      if (Component) setPage(() => Component);
    } catch {
      // The reason the whole page is loaded again is because some browsers remember a failed file, and a new version of Storee has other files.
      const isReachable = await fetch(window.location.href)
        .then((res) => res.ok)
        .catch(() => false);
      if (isReachable) window.location.reload();
    }
    setIsTrying(false);
  }).current;

  useEffect(() => {
    window.addEventListener('online', tryAgain);
    return () => window.removeEventListener('online', tryAgain);
  }, [tryAgain]);

  if (Page) return <Page />;
  return (
    <main id="main-content" className="flex justify-center p-4">
      <EmptyState
        role="alert"
        tone="bad"
        icon={WifiOff}
        className="w-full max-w-md"
        title="We cannot open this page"
        hint="Check your internet connection. The page opens when you are online again."
      >
        <div className="flex flex-wrap justify-center gap-2">
          <Button isLoading={isTrying} onClick={tryAgain}>
            Try again
          </Button>
          <Button variant="outline" onClick={() => window.history.back()}>
            Go back
          </Button>
        </div>
      </EmptyState>
    </main>
  );
};
