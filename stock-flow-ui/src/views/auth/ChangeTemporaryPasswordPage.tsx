import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import type { FormEvent, SubmitEvent } from 'react';
import { changeTemporaryPassword } from '../../api/auth/authApi';
import { endSession, getAccessToken } from '../../store/session';
import { FoundationPage } from '../FoundationPage';
import { validateTemporaryPassword } from './temporaryPasswordValidation';
import type { PasswordErrors } from './temporaryPasswordValidation';
import { useSubmission } from '../../hooks/useSubmission';

const passwordFields = [
  { name: 'currentPassword', label: 'Temporary password', autoComplete: 'current-password' },
  { name: 'newPassword', label: 'New password', autoComplete: 'new-password' },
  { name: 'confirmPassword', label: 'Confirm new password', autoComplete: 'new-password' },
] as const;

export function ChangeTemporaryPasswordPage() {
  const [fieldErrors, setFieldErrors] = useState<PasswordErrors>({});
  const { pending, error, submit, clearError } = useSubmission();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const request = {
      currentPassword: String(data.get('currentPassword') ?? ''),
      newPassword: String(data.get('newPassword') ?? ''),
      confirmPassword: String(data.get('confirmPassword') ?? ''),
    };
    const errors = validateTemporaryPassword(request);
    setFieldErrors(errors);

    const invalidField = passwordFields.find(({ name }) => errors[name]);
    if (invalidField) {
      const input = form.elements.namedItem(invalidField.name);
      if (input instanceof HTMLInputElement) input.focus();
      return;
    }

    const token = getAccessToken();
    void submit(async (signal) => {
      await changeTemporaryPassword(request, signal);
      if (!signal.aborted && getAccessToken() === token) endSession('passwordChanged');
    });
  }

  function handleChange(event: FormEvent<HTMLFormElement>) {
    clearError();
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;

    const changedField = passwordFields.find(({ name }) => name === input.name);
    if (changedField) {
      setFieldErrors((errors) => ({ ...errors, [changedField.name]: undefined }));
    }
  }

  return (
    <FoundationPage title="Change temporary password">
      <Typography color="text.secondary">
        Set a new password to continue. You’ll use it to sign in again.
      </Typography>
      {error && <Alert severity="error">{error}</Alert>}
      <Stack
        component="form"
        noValidate
        spacing={2.5}
        onSubmit={handleSubmit}
        onChange={handleChange}
      >
        {passwordFields.map(({ name, label, autoComplete }) => (
          <TextField
            key={name}
            name={name}
            label={label}
            autoComplete={autoComplete}
            autoFocus={name === 'currentPassword'}
            type="password"
            fullWidth
            required
            disabled={pending}
            error={Boolean(fieldErrors[name])}
            helperText={
              fieldErrors[name] ??
              (name === 'newPassword'
                ? 'Use 8 to 72 characters, including uppercase, lowercase, a number, and a special character. Maximum 72 UTF-8 bytes.'
                : undefined)
            }
          />
        ))}
        <Button type="submit" variant="contained" size="large" loading={pending}>
          {pending ? 'Changing password…' : 'Change password'}
        </Button>
      </Stack>
    </FoundationPage>
  );
}
