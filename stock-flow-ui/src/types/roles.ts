export const roles = { admin: 'admin', manager: 'manager', staff: 'staff' } as const;

export type RoleKey = (typeof roles)[keyof typeof roles];
