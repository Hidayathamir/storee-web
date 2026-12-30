import { TriangleAlert } from 'lucide-react';

import { Button } from '../ui/button';
import { EmptyState } from '../ui/empty-state';

export const MainErrorFallback = () => (
  <main
    id="main-content"
    className="flex min-h-screen flex-col items-center justify-center p-4"
  >
    <EmptyState
      role="alert"
      tone="bad"
      icon={TriangleAlert}
      className="w-full max-w-md"
      title="Something went wrong"
      hint="This is our mistake. Open the page again, or go to the home page."
    >
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => window.location.reload()}>Open again</Button>
        <Button
          variant="outline"
          onClick={() => window.location.assign(window.location.origin)}
        >
          Go to home
        </Button>
      </div>
    </EmptyState>
  </main>
);
