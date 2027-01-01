import { Lock } from 'lucide-react';
import { Link, Outlet } from 'react-router';

import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { paths } from '@/config/paths';
import { useUser } from '@/lib/auth';

import { ContentLayout } from './content-layout';

export const AdminRoute = () => {
  const user = useUser();
  if (user.data?.is_admin) return <Outlet />;
  return (
    <ContentLayout title="Only for admins">
      <EmptyState
        icon={Lock}
        title="Only an admin can open this page"
        hint="Your account is not an admin account."
      >
        <Link to={paths.home.getHref()} className={buttonVariants()}>
          Go to the shop
        </Link>
      </EmptyState>
    </ContentLayout>
  );
};
