export const endpoints = {
  auth: {
    login: '/auth/login',
    changeTemporaryPassword: '/auth/change-temporary-password',
  },
  users: {
    list: '/user-management/fetch',
    create: '/user-management/save',
    roles: '/user-management/roles',
    companies: '/user-management/companies',
  },
} as const;
