import {
  Alert,
  AppBar,
  Avatar,
  Box,
  Button,
  Collapse,
  Drawer,
  List,
  ListItemButton,
  ListItemText,
  Paper,
  Stack,
  Toolbar,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useEffect, useState } from 'react';
import { Link, matchPath, Outlet, useLocation } from 'react-router';
import { getMenu } from '../menu-items';
import type { MenuItem } from '../menu-items';
import { useAppDispatch, useAppSelector } from '../store';
import { loadAssignedTenants } from '../store/slices/tenants/tenantsSlice';
import { clearTenantPreference, saveTenantPreference } from '../store/tenantPreference';
import { canSwitchCompanies } from '../types/roles';
import { AppBreadcrumbs } from '../ui-component/breadcrumbs/AppBreadcrumbs';
import { CompanySwitcher } from './CompanySwitcher';
import { SignOutButton } from './SignOutButton';

function NavigationItem({ item, onNavigate }: { item: MenuItem; onNavigate: () => void }) {
  const [expanded, setExpanded] = useState(true);
  const { pathname } = useLocation();

  if (item.path && !item.children) {
    const selected = Boolean(matchPath({ path: item.path, end: false }, pathname));
    return (
      <ListItemButton
        component={Link}
        to={item.path}
        selected={selected}
        onClick={onNavigate}
        aria-current={selected ? 'page' : undefined}
        sx={{
          minHeight: 42,
          my: 0.5,
          '&.Mui-selected': { fontWeight: 700 },
        }}
      >
        <ListItemText
          primary={item.title}
          slotProps={{ primary: { variant: 'body2', fontWeight: 650 } }}
        />
      </ListItemButton>
    );
  }

  return (
    <>
      <ListItemButton
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        sx={{ color: 'text.secondary', minHeight: 42 }}
      >
        {item.icon && (
          <Box component="span" aria-hidden="true" sx={{ mr: 1.25, color: 'primary.main' }}>
            {item.icon}
          </Box>
        )}
        <ListItemText
          primary={item.title}
          slotProps={{ primary: { variant: 'body2', fontWeight: 650 } }}
        />
        <span aria-hidden="true">{expanded ? '▾' : '▸'}</span>
      </ListItemButton>
      <Collapse in={expanded}>
        <List component="div" disablePadding sx={{ pl: 1 }}>
          {item.children?.map((child) => (
            <NavigationItem key={child.id} item={child} onNavigate={onNavigate} />
          ))}
        </List>
      </Collapse>
    </>
  );
}

export function AppLayout() {
  const dispatch = useAppDispatch();
  const session = useAppSelector((state) => state.auth);
  const { email, roleKeys } = session;
  const isManager = session.status === 'authenticated' && canSwitchCompanies(roleKeys);
  const tenants = useAppSelector((state) => state.tenants);
  const showCompanyControl = isManager && tenants.assignedTenants.length > 0;
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!isManager) return;
    const request = dispatch(loadAssignedTenants());
    return () => request.abort();
  }, [dispatch, isManager, retry, session]);
  useEffect(() => {
    if (!isManager || !email || tenants.status !== 'ready') return;
    if (tenants.activeTenantId === null) clearTenantPreference();
    else saveTenantPreference(email, tenants.activeTenantId);
  }, [email, isManager, tenants.activeTenantId, tenants.status]);

  const menu = getMenu(roleKeys);
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const open = desktop ? desktopOpen : mobileOpen;
  const sidebarOpen = desktop && desktopOpen && menu.length > 0;
  const brand = (
    <Stack direction="row" alignItems="center" spacing={1.25} sx={{ flexShrink: 0 }}>
      <Box
        component="span"
        aria-hidden="true"
        sx={{
          display: 'grid',
          placeItems: 'center',
          width: 34,
          height: 34,
          borderRadius: '9px',
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
          typography: 'caption',
          fontWeight: 750,
        }}
      >
        SF
      </Box>
      <Typography variant="h6" component="span" sx={{ fontSize: '1.075rem' }}>
        StockFlow
      </Typography>
    </Stack>
  );
  const navigation = (
    <List component="nav" aria-label="Main navigation" sx={{ px: 1.5, py: 1.5 }}>
      {menu.map((item) => (
        <NavigationItem key={item.id} item={item} onNavigate={() => setMobileOpen(false)} />
      ))}
    </List>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100dvh' }}>
      {sidebarOpen && (
        <Box
          component="aside"
          sx={{
            width: 216,
            height: '100dvh',
            flexShrink: 0,
            position: 'sticky',
            top: 0,
            overflowY: 'auto',
            bgcolor: 'dashboard.chromeSurface',
            borderRight: 1,
            borderColor: 'divider',
          }}
        >
          <Box sx={{ minHeight: 64, display: 'flex', alignItems: 'center', px: 2.5 }}>{brand}</Box>
          {navigation}
        </Box>
      )}
      {!desktop && menu.length > 0 && (
        <Drawer
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          slotProps={{
            paper: { sx: { width: 248, maxWidth: '85vw', bgcolor: 'dashboard.chromeSurface' } },
          }}
        >
          <Box sx={{ p: 2.5, pb: 0.5 }}>{brand}</Box>
          {navigation}
        </Drawer>
      )}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <AppBar
          position="sticky"
          color="default"
          elevation={0}
          sx={{
            bgcolor: 'dashboard.chromeSurface',
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <Toolbar
            sx={{ gap: { xs: 1, sm: 1.5 }, flexWrap: 'wrap', px: { xs: 1.5, sm: 3 }, py: 1 }}
          >
            {menu.length > 0 && (
              <Button
                size="small"
                aria-label={open ? 'Hide navigation' : 'Show navigation'}
                aria-expanded={open}
                sx={{
                  minWidth: 36,
                  border: 1,
                  borderColor: 'divider',
                  px: 0,
                  flexShrink: 0,
                  fontSize: '1rem',
                }}
                onClick={() =>
                  desktop ? setDesktopOpen(!desktopOpen) : setMobileOpen(!mobileOpen)
                }
              >
                <span aria-hidden="true">☰</span>
              </Button>
            )}
            {sidebarOpen ? <AppBreadcrumbs menu={menu} /> : brand}
            {showCompanyControl && (
              <Box
                sx={{
                  order: { xs: 1, md: 0 },
                  width: { xs: '100%', md: 'auto' },
                  maxWidth: { md: '55%' },
                  minWidth: 0,
                  ml: { md: 'auto' },
                }}
              >
                <CompanySwitcher />
              </Box>
            )}
            <Stack
              direction="row"
              alignItems="center"
              spacing={1}
              sx={{
                ml: { xs: 'auto', md: showCompanyControl ? 0 : 'auto' },
                minWidth: 0,
                flexShrink: 1,
              }}
            >
              {email && (
                <>
                  <Avatar
                    aria-hidden="true"
                    sx={{
                      display: { xs: 'none', sm: 'flex' },
                      width: 32,
                      height: 32,
                      bgcolor: 'dashboard.accentSurface',
                      color: 'primary.dark',
                      fontSize: '0.875rem',
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {email[0].toUpperCase()}
                  </Avatar>
                  <Typography variant="body2" color="text.secondary" noWrap title={email}>
                    {email}
                  </Typography>
                </>
              )}
              <SignOutButton />
            </Stack>
          </Toolbar>
        </AppBar>
        <Stack
          component="main"
          spacing={{ xs: 2, sm: 2.5 }}
          sx={{ minWidth: 0, maxWidth: 1500, mx: 'auto', p: { xs: 2, md: 3, xl: 4 } }}
        >
          {!sidebarOpen && <AppBreadcrumbs menu={menu} />}
          {!isManager || tenants.activeTenantId !== null ? (
            <Outlet key={isManager ? tenants.scopeVersion : undefined} />
          ) : tenants.status === 'failed' ? (
            <Alert
              severity="error"
              action={
                <Button color="inherit" size="small" onClick={() => setRetry((value) => value + 1)}>
                  Retry
                </Button>
              }
            >
              {tenants.error}
            </Alert>
          ) : (
            <Paper
              variant="outlined"
              sx={{
                p: { xs: 2, sm: 3 },
                boxShadow: (theme) => theme.palette.dashboard.surfaceShadow,
              }}
            >
              <Typography role="status" color="text.secondary">
                {tenants.status !== 'ready'
                  ? 'Loading companies…'
                  : tenants.assignedTenants.length === 0
                    ? 'You have no active company assignments.'
                    : 'Choose a company to continue.'}
              </Typography>
            </Paper>
          )}
        </Stack>
      </Box>
    </Box>
  );
}
