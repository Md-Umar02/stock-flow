import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import { useAppSelector } from '../store';
import type { SessionStatus } from '../store/slices/auth/authSlice';
import { roles } from '../types/roles';
import { paths } from './paths';

function useSessionRoute() {
  const { status, roleKeys } = useAppSelector((state) => state.auth);

  if (status === 'anonymous') return paths.login;
  if (status === 'restricted') return paths.changeTemporaryPassword;
  return roleKeys.includes(roles.admin) ? paths.userManagement : paths.workspace;
}

export function SessionRedirect() {
  return <Navigate to={useSessionRoute()} replace />;
}

export function RequireSession({
  status,
  children,
}: {
  status: SessionStatus;
  children: ReactNode;
}) {
  const session = useAppSelector((state) => state.auth.status);
  const redirect = useSessionRoute();
  return session === status ? children : <Navigate to={redirect} replace />;
}
