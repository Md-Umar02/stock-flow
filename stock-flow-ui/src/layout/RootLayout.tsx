import { AppBar, Button, Container, Toolbar, Typography } from '@mui/material';
import { Outlet } from 'react-router';
import { useAppSelector } from '../store';
import { endSession } from '../store/session';

export function RootLayout() {
  const session = useAppSelector((state) => state.auth.status);

  return (
    <>
      <AppBar
        component="header"
        position="static"
        color="default"
        elevation={0}
        sx={{ bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}
      >
        <Toolbar disableGutters>
          <Container
            maxWidth="lg"
            sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <Typography variant="h6" component="span" fontWeight={700} color="primary.main">
              StockFlow
            </Typography>
            {session !== 'anonymous' && <Button onClick={() => endSession()}>Sign out</Button>}
          </Container>
        </Toolbar>
      </AppBar>
      <Container component="main" maxWidth="sm" sx={{ py: { xs: 4, sm: 8 } }}>
        <Outlet />
      </Container>
    </>
  );
}
