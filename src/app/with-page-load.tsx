import { RouteObject } from 'react-router';

import { PageLoad } from '@/components/errors/page-load';

// The reason a failed page gets its own component is because React Router shows a white page when the file of a page does not load.
export const withPageLoad = (route: RouteObject): RouteObject => {
  const { lazy, children } = route;
  const next = { ...route } as RouteObject;
  if (typeof lazy === 'function') {
    const load = lazy as () => Promise<{ Component?: React.ComponentType }>;
    next.lazy = () =>
      load().catch(() => ({ Component: () => <PageLoad load={load} /> }));
  }
  if (children) next.children = children.map(withPageLoad);
  return next;
};
