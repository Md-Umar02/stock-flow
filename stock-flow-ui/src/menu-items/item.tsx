import type { ReactNode } from 'react';
import { matchPath } from 'react-router';
import { paths } from '../routes/paths';
import { roles } from '../types/roles';
import type { RoleKey } from '../types/roles';

export interface MenuItem {
  id: string;
  title: string;
  breadcrumb: string;
  icon?: ReactNode;
  path?: string;
  roles?: readonly RoleKey[];
  visible?: (roleKeys: readonly RoleKey[]) => boolean;
  children?: readonly MenuItem[];
}

const menuItems: readonly MenuItem[] = [
  {
    id: 'dashboard',
    title: 'Dashboard',
    breadcrumb: 'Dashboard',
    icon: '⌂',
    path: paths.workspace,
    roles: [roles.admin, roles.manager, roles.staff],
  },
  {
    id: 'products',
    title: 'Products',
    breadcrumb: 'Products',
    icon: '▣',
    path: paths.products,
    roles: [roles.admin, roles.manager, roles.staff],
  },
  {
    id: 'settings',
    title: 'Settings',
    breadcrumb: 'Settings',
    icon: '⚙',
    children: [
      {
        id: 'user-management',
        title: 'User Management',
        breadcrumb: 'User Management',
        path: paths.userManagement,
        roles: [roles.admin],
      },
      {
        id: 'hub-locations',
        title: 'Hub Location',
        breadcrumb: 'Hub Location',
        path: paths.hubLocations,
        roles: [roles.admin],
      },
      {
        id: 'categories',
        title: 'Category Management',
        breadcrumb: 'Category Management',
        path: paths.categories,
        roles: [roles.admin],
      },
      {
        id: 'suppliers',
        title: 'Supplier Management',
        breadcrumb: 'Supplier Management',
        path: paths.suppliers,
        roles: [roles.admin],
      },
    ],
  },
];

export function getMenu(roleKeys: readonly RoleKey[], items = menuItems): MenuItem[] {
  return items.flatMap((item) => {
    if (item.roles && !item.roles.some((role) => roleKeys.includes(role))) return [];
    if (item.visible && !item.visible(roleKeys)) return [];
    if (!item.children) return [item];

    const children = getMenu(roleKeys, item.children);
    return children.length ? [{ ...item, children }] : [];
  });
}

export function getMenuTrail(pathname: string, items: readonly MenuItem[]): MenuItem[] {
  for (const item of items) {
    const trail = item.children ? getMenuTrail(pathname, item.children) : [];
    if (trail.length || (item.path && matchPath({ path: item.path, end: false }, pathname))) {
      return [item, ...trail];
    }
  }
  return [];
}
