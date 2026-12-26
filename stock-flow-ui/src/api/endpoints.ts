export const endpoints = {
  locations: {
    countries: '/locations/countries',
    states: '/locations/states',
    cities: '/locations/cities',
  },
  hubs: {
    list: '/hub-locations',
    create: '/hub-locations',
    dropdown: '/hub-locations/dropdown',
    detail: (id: number) => `/hub-locations/${id}`,
    status: (id: number) => `/hub-locations/${id}/status`,
  },
  categories: {
    list: '/categories',
    create: '/categories',
    dropdown: '/categories/dropdown',
    detail: (id: number) => `/categories/${id}`,
    status: (id: number) => `/categories/${id}/status`,
  },
  suppliers: {
    list: '/suppliers/list',
    create: '/suppliers',
    dropdown: '/suppliers/dropdown',
    detail: (id: number) => `/suppliers/${id}`,
    status: (id: number) => `/suppliers/${id}/status`,
  },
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
