import { Alert, Button, Stack, TextField } from '@mui/material';
import type { SubmitEvent } from 'react';
import { login } from '../../api/auth/authApi';
import { useAppSelector } from '../../store';
import { startSession } from '../../store/session';
import { FoundationPage } from '../FoundationPage';
import { useSubmission } from '../../hooks/useSubmission';

export function LoginPage() {
  const notice = useAppSelector((state) => state.auth.notice);
  const { pending, error, submit, clearError } = useSubmission();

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
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          disabled={pending}
        />
        <Button type="submit" variant="contained" size="large" loading={pending}>
          {pending ? 'Signing in…' : 'Sign in'}
        </Button>
      </Stack>
    </FoundationPage>
  );
}
