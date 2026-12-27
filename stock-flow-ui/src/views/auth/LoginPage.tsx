import {
  Alert,
  Button,
  IconButton,
  InputAdornment,
  Stack,
  SvgIcon,
  TextField,
} from '@mui/material';
import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { login } from '../../api/auth/authApi';
import { useAppSelector } from '../../store';
import { startSession } from '../../store/session';
import { FoundationPage } from '../FoundationPage';
import { useSubmission } from '../../hooks/useSubmission';

export function LoginPage() {
  const notice = useAppSelector((state) => state.auth.notice);
  const { pending, error, submit, clearError } = useSubmission();
  const [passwordVisible, setPasswordVisible] = useState(false);

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');

    void submit(async (signal) => {
      const session = await login({ email, password }, signal);
      if (!signal.aborted) {
        startSession(
          session.accessToken,
          session.mustChangePassword,
          session.email,
          session.roleKeys,
          session.themeKey,
          false,
          session.tenantId,
        );
      }
    });
  }

  return (
    <FoundationPage title="Sign in">
      {notice === 'passwordChanged' && (
        <Alert severity="success">Password changed. Sign in with your new password.</Alert>
      )}
      {notice === 'reauthenticate' && (
        <Alert severity="info">Your session ended. Sign in again to continue.</Alert>
      )}
      {error && <Alert severity="error">{error}</Alert>}
      <Stack component="form" spacing={2.5} onSubmit={handleSubmit} onChange={clearError}>
        <TextField
          autoFocus
          required
          fullWidth
          name="email"
          label="Work email"
          type="email"
          autoComplete="username"
          disabled={pending}
        />
        <TextField
          required
          fullWidth
          id="sign-in-password"
          name="password"
          label="Password"
          type={passwordVisible ? 'text' : 'password'}
          autoComplete="current-password"
          disabled={pending}
          slotProps={{
            input: {
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    type="button"
                    edge="end"
                    disabled={pending}
                    aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                    aria-controls="sign-in-password"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => setPasswordVisible((visible) => !visible)}
                  >
                    <SvgIcon aria-hidden="true">
                      <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                        <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
                        <circle cx="12" cy="12" r="2.5" />
                        {passwordVisible && <path d="m3 3 18 18" />}
                      </g>
                    </SvgIcon>
                  </IconButton>
                </InputAdornment>
              ),
            },
          }}
        />
        <Button type="submit" variant="contained" size="large" loading={pending}>
          {pending ? 'Signing in…' : 'Sign in'}
        </Button>
      </Stack>
    </FoundationPage>
  );
}
