import type { ReactNode } from 'react';
import { useAppSelector } from '../store';
import type { RoleKey } from '../types/roles';
import { FoundationPage } from '../views/FoundationPage';

export function RoleGuard({
  allowed,
  children,
}: {
  allowed: readonly RoleKey[];
  children: ReactNode;
}) {
  const roleKeys = useAppSelector((state) => state.auth.roleKeys);
  if (!allowed.some((role) => roleKeys.includes(role))) {
    return (
      <FoundationPage title="Access denied">
        Your account does not have access to this page.
      </FoundationPage>
    );
  }
  return children;
}
