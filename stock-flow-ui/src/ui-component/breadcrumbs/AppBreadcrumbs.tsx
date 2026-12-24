import { Breadcrumbs, Link, Typography } from '@mui/material';
import { Link as RouterLink, useLocation } from 'react-router';
import { getMenuTrail } from '../../menu-items';
import type { MenuItem } from '../../menu-items';
import { paths } from '../../routes/paths';

export function AppBreadcrumbs({ menu }: { menu: readonly MenuItem[] }) {
  const { pathname } = useLocation();
  const trail = getMenuTrail(pathname, menu);

  return (
    <Breadcrumbs aria-label="Breadcrumb">
      {pathname === paths.workspace ? (
        <Typography aria-current="page" variant="body2">
          Home
        </Typography>
      ) : (
        <Link component={RouterLink} to={paths.workspace} variant="body2" underline="hover">
          Home
        </Link>
      )}
      {trail.map((item, index) =>
        item.path && index < trail.length - 1 ? (
          <Link
            key={item.id}
            component={RouterLink}
            to={item.path}
            variant="body2"
            underline="hover"
          >
            {item.breadcrumb}
          </Link>
        ) : (
          <Typography
            key={item.id}
            variant="body2"
            aria-current={index === trail.length - 1 ? 'page' : undefined}
          >
            {item.breadcrumb}
          </Typography>
        ),
      )}
    </Breadcrumbs>
  );
}
