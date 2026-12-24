export interface AuthenticatedUser {
  id: number;
  mustChangePassword: boolean;
  roleKeys: string[];
}

export const activeRoleSelection = {
  where: { isActive: 1 },
  select: { role: { select: { titleKey: true } } },
};
