import * as React from 'react';

import { useUser } from './auth';

export const useAuthorization = () => {
  const user = useUser();

  const checkAccess = React.useCallback(() => true, []);

  return { checkAccess, role: undefined, user: user.data };
};

type AuthorizationProps = {
  forbiddenFallback?: React.ReactNode;
  children: React.ReactNode;
  allowedRoles?: string[];
  policyCheck?: boolean;
};

export const Authorization = ({
  forbiddenFallback = null,
  children,
  policyCheck,
}: AuthorizationProps) => {
  const canAccess = policyCheck ?? true;
  return <>{canAccess ? children : forbiddenFallback}</>;
};

export enum ROLES {
  ADMIN = 'ADMIN',
  USER = 'USER',
}

export const POLICIES = {};
