export const roles = { admin: 'admin', manager: 'manager', staff: 'staff' } as const;

export type RoleKey = (typeof roles)[keyof typeof roles];

export function canSwitchCompanies(roleKeys: readonly RoleKey[]): boolean {
  return (
    roleKeys.includes(roles.manager) &&
    !roleKeys.includes(roles.admin) &&
    !roleKeys.includes(roles.staff)
  );
}
