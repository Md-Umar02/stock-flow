import { Alert, Button, Container, CssBaseline, ThemeProvider, Typography } from '@mui/material';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { RouterProvider } from 'react-router/dom';
import { router } from './routes';
import { store, useAppSelector } from './store';
import { restoreSession } from './store/session';
import { selectActiveTenant } from './store/slices/tenants/tenantsSlice';
import { resolveTenantTheme } from './themes';

function ThemedApp() {
  const activeTenant = useAppSelector(selectActiveTenant);
  const sessionThemeKey = useAppSelector((state) => state.auth.themeKey);
  const [restored, setRestored] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void restoreSession(controller.signal).then(
      () => {
        if (!controller.signal.aborted) setRestored(true);
      },
      (cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : 'Unable to restore your session.');
        }
      },
    );
    return () => controller.abort();
  }, [attempt]);

  return (
    <ThemeProvider
      theme={resolveTenantTheme(activeTenant?.themeKey ?? sessionThemeKey ?? undefined)}
    >
      <CssBaseline />
      {restored ? (
        <RouterProvider router={router} />
      ) : (
        <Container component="main" maxWidth="sm" sx={{ py: 4 }}>
          {error ? (
            <Alert
              severity="error"
              action={
                <Button
                  color="inherit"
                  onClick={() => {
                    setError(null);
                    setAttempt((value) => value + 1);
                  }}
                >
                  Retry
                </Button>
              }
            >
              {error}
            </Alert>
          ) : (
            <Typography role="status">Checking your session…</Typography>
          )}
        </Container>
      )}
    </ThemeProvider>
  );
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('The StockFlow root element is missing.');
}

createRoot(root).render(
  <StrictMode>
    <Provider store={store}>
      <ThemedApp />
    </Provider>
  </StrictMode>,
);
