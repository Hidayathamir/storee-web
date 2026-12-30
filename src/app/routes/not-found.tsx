import { SearchX } from 'lucide-react';
import { Link } from 'react-router';

import { StoreLayout } from '@/components/layouts/store-layout';
import { Head } from '@/components/seo';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { paths } from '@/config/paths';

const NotFoundRoute = () => (
  <StoreLayout>
    <Head title="Page not found" />
    <h1 className="sr-only">Page not found</h1>
    <EmptyState
      icon={SearchX}
      title="We cannot find this page"
      hint="The link is wrong, or the page is gone."
    >
      <Link to={paths.home.getHref()} replace className={buttonVariants()}>
        Go to home
      </Link>
    </EmptyState>
  </StoreLayout>
);

export default NotFoundRoute;
