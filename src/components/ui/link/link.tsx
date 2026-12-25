import { Link as RouterLink, NavLink, useLocation } from 'react-router';
import type { LinkProps } from 'react-router';

import { cn } from '@/utils/cn';

export const Link = ({ className, children, to, ...props }: LinkProps) => {
  const location = useLocation();
  const href = typeof to === 'string' ? to : undefined;
  // The reason aria-current is set here is because NavLink styling alone does not tell screen readers which page is active.
  const isActive =
    !!href && href !== '/' && location.pathname.startsWith(href.split('?')[0]);
  const Comp = isActive ? NavLink : RouterLink;
  return (
    <Comp
      className={cn('text-muted-foreground hover:text-foreground', className)}
      to={to}
      aria-current={isActive ? 'page' : undefined}
      {...(props as object)}
    >
      {children}
    </Comp>
  );
};
