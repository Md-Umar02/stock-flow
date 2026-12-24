import {
  Alert,
  Button,
  IconButton,
  InputAdornment,
  Stack,
  SvgIcon,
  TextField,
  Typography,
} from '@mui/material';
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
  const [visiblePasswords, setVisiblePasswords] = useState<
    Partial<Record<(typeof passwordFields)[number]['name'], boolean>>
  >({});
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
            id={name}
            name={name}
            label={label}
            autoComplete={autoComplete}
            autoFocus={name === 'currentPassword'}
            type={visiblePasswords[name] ? 'text' : 'password'}
            fullWidth
            required
            disabled={pending}
            slotProps={{
              input: {
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      type="button"
                      edge="end"
                      disabled={pending}
                      aria-label={`${visiblePasswords[name] ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
                      aria-controls={name}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() =>
                        setVisiblePasswords((previous) => ({
                          ...previous,
                          [name]: !previous[name],
                        }))
                      }
                    >
                      <SvgIcon aria-hidden="true">
                        <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                          <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
                          <circle cx="12" cy="12" r="2.5" />
                          {visiblePasswords[name] && <path d="m3 3 18 18" />}
                        </g>
                      </SvgIcon>
                    </IconButton>
                  </InputAdornment>
                ),
              },
            }}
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
