export const endpoints = {
  tenants: {
    mine: '/tenants/my-tenants',
  },
  auth: {
    login: '/auth/login',
    session: '/auth/session',
    changeTemporaryPassword: '/auth/change-temporary-password',
  },
  users: {
    list: '/user-management/fetch',
    create: '/user-management/save',
    roles: '/user-management/roles',
    companies: '/user-management/companies',
  },
} as const;
