import {
  AppBar,
  Avatar,
  Box,
  Button,
  Collapse,
  Drawer,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  Toolbar,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useState } from 'react';
import { Link, matchPath, Outlet, useLocation } from 'react-router';
import { getMenu } from '../menu-items';
import type { MenuItem } from '../menu-items';
import { useAppSelector } from '../store';
import { endSession } from '../store/session';
import { AppBreadcrumbs } from '../ui-component/breadcrumbs/AppBreadcrumbs';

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
        sx={{ borderRadius: 1 }}
      >
        <ListItemText primary={item.title} />
      </ListItemButton>
    );
  }

  return (
    <>
      <ListItemButton
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        sx={{ borderRadius: 1 }}
      >
        {item.icon && (
          <Box component="span" aria-hidden="true" sx={{ mr: 1.5 }}>
            {item.icon}
          </Box>
        )}
        <ListItemText primary={item.title} />
        <span aria-hidden="true">{expanded ? '▾' : '▸'}</span>
      </ListItemButton>
      <Collapse in={expanded}>
        <List component="div" disablePadding sx={{ pl: 2 }}>
          {item.children?.map((child) => (
            <NavigationItem key={child.id} item={child} onNavigate={onNavigate} />
          ))}
        </List>
      </Collapse>
    </>
  );
}

export function AppLayout() {
  const { email, roleKeys } = useAppSelector((state) => state.auth);
  const menu = getMenu(roleKeys);
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const open = desktop ? desktopOpen : mobileOpen;
  const navigation = (
    <List component="nav" aria-label="Main navigation" sx={{ p: 2 }}>
      {menu.map((item) => (
        <NavigationItem key={item.id} item={item} onNavigate={() => setMobileOpen(false)} />
      ))}
    </List>
  );

  return (
    <>
      <AppBar
        position="sticky"
        color="default"
        elevation={0}
        sx={{ bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}
      >
        <Toolbar sx={{ gap: 1 }}>
          {menu.length > 0 && (
            <Button
              size="small"
              aria-label={open ? 'Hide navigation' : 'Show navigation'}
              aria-expanded={open}
              sx={{ minWidth: 36 }}
              onClick={() => (desktop ? setDesktopOpen(!desktopOpen) : setMobileOpen(!mobileOpen))}
            >
              <span aria-hidden="true">☰</span>
            </Button>
          )}
          <Typography variant="h6" component="span" fontWeight={700} color="primary.main">
            StockFlow
          </Typography>
          <Stack direction="row" alignItems="center" spacing={1} sx={{ ml: 'auto', minWidth: 0 }}>
            {email && (
              <>
                <Avatar aria-hidden="true" sx={{ width: 30, height: 30, bgcolor: 'primary.main' }}>
                  {email[0].toUpperCase()}
                </Avatar>
                <Typography variant="body2" noWrap title={email}>
                  {email}
                </Typography>
              </>
            )}
            <Button onClick={() => endSession()} sx={{ flexShrink: 0 }}>
              Sign out
            </Button>
          </Stack>
        </Toolbar>
      </AppBar>
      <Box sx={{ display: 'flex', minHeight: 'calc(100dvh - 65px)' }}>
        {menu.length > 0 &&
          (desktop ? (
            desktopOpen && (
              <Box
                component="aside"
                sx={{
                  width: 240,
                  flexShrink: 0,
                  bgcolor: 'background.paper',
                  borderRight: 1,
                  borderColor: 'divider',
                }}
              >
                {navigation}
              </Box>
            )
          ) : (
            <Drawer
              open={mobileOpen}
              onClose={() => setMobileOpen(false)}
              slotProps={{ paper: { sx: { width: 260, maxWidth: '85vw' } } }}
            >
              {navigation}
            </Drawer>
          ))}
        <Stack component="main" spacing={2.5} sx={{ flex: 1, minWidth: 0, p: { xs: 2, md: 3 } }}>
          <AppBreadcrumbs menu={menu} />
          <Outlet />
        </Stack>
      </Box>
    </>
  );
}
