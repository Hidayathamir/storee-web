import { Outlet } from 'react-router';

import { DashboardLayout } from '@/components/layouts';
import { Button } from '@/components/ui/button';

export const ErrorBoundary = () => {
  return (
    <DashboardLayout>
      <div
        className="flex flex-col items-center justify-center gap-3 py-16 text-center"
        role="alert"
      >
        <h2 className="text-lg font-semibold">Something went wrong</h2>
        <p className="text-sm text-muted-foreground">
          This page failed to load. Try again.
        </p>
        <Button onClick={() => window.location.assign(window.location.origin)}>
          Refresh
        </Button>
      </div>
    </DashboardLayout>
  );
};

const AppRoot = () => {
  return (
    <DashboardLayout>
      <Outlet />
    </DashboardLayout>
  );
};

export default AppRoot;
