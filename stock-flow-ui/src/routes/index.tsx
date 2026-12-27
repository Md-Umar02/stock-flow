import { Link as MuiLink, Typography } from '@mui/material';
import { createBrowserRouter, Link } from 'react-router';
import { AppLayout } from '../layout/AppLayout';
import { RootLayout } from '../layout/RootLayout';
import { roles } from '../types/roles';
import { ChangeTemporaryPasswordPage } from '../views/auth/ChangeTemporaryPasswordPage';
import { LoginPage } from '../views/auth/LoginPage';
import { FoundationPage } from '../views/FoundationPage';
import { HubLocationsPage } from '../views/hub-locations';
import { CategoriesPage } from '../views/categories';
import { SuppliersPage } from '../views/suppliers';
import { ProductsPage } from '../views/products';
import { UserManagementPage } from '../views/user-management';
import { paths } from './paths';
import { RoleGuard } from './RoleGuard';
import { RequireSession, SessionRedirect } from './SessionRoutes';

export const router = createBrowserRouter([
  { path: paths.home, element: <SessionRedirect /> },
  {
    element: <RootLayout />,
    children: [
      {
        path: paths.login,
        element: (
          <RequireSession status="anonymous">
            <LoginPage />
          </RequireSession>
        ),
      },
      {
        path: paths.changeTemporaryPassword,
        element: (
          <RequireSession status="restricted">
            <ChangeTemporaryPasswordPage />
          </RequireSession>
        ),
      },
      {
        path: '*',
        element: (
          <FoundationPage title="Page not found">
            <MuiLink component={Link} to={paths.home}>
              Return to StockFlow
            </MuiLink>
          </FoundationPage>
        ),
      },
    ],
  },
  {
    element: (
      <RequireSession status="authenticated">
        <AppLayout />
      </RequireSession>
    ),
    children: [
      {
        path: paths.workspace,
        element: (
          <FoundationPage title="Dashboard">
            <Typography color="text.secondary">You’re signed in to StockFlow.</Typography>
          </FoundationPage>
        ),
      },
      {
        path: paths.products,
        element: (
          <RoleGuard allowed={[roles.admin, roles.manager, roles.staff]}>
            <ProductsPage />
          </RoleGuard>
        ),
      },
      {
        path: paths.userManagement,
        element: (
          <RoleGuard allowed={[roles.admin]}>
            <UserManagementPage />
          </RoleGuard>
        ),
      },
      {
        path: paths.hubLocations,
        element: (
          <RoleGuard allowed={[roles.admin]}>
            <HubLocationsPage />
          </RoleGuard>
        ),
      },
      {
        path: paths.categories,
        element: (
          <RoleGuard allowed={[roles.admin]}>
            <CategoriesPage />
          </RoleGuard>
        ),
      },
      {
        path: paths.suppliers,
        element: (
          <RoleGuard allowed={[roles.admin]}>
            <SuppliersPage />
          </RoleGuard>
        ),
      },
    ],
  },
]);
