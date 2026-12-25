export interface AuthenticatedUser {
  id: number;
  email: string;
  mustChangePassword: boolean;
  roleKeys: string[];
}

export const activeRoleSelection = {
  where: { isActive: 1 },
  select: { role: { select: { titleKey: true } } },
};
