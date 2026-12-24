import type { ChangeTemporaryPasswordRequest } from '../../api/auth/authApi';

export type PasswordErrors = Partial<Record<keyof ChangeTemporaryPasswordRequest, string>>;

export function validateTemporaryPassword({
  currentPassword,
  newPassword,
  confirmPassword,
}: ChangeTemporaryPasswordRequest): PasswordErrors {
  const errors: PasswordErrors = {};

  for (const [field, value] of [
    ['currentPassword', currentPassword],
    ['newPassword', newPassword],
    ['confirmPassword', confirmPassword],
  ] as const) {
    // The API's validator counts surrogate pairs and presentation sequences as one character.
    const length = Array.from(value.replace(/([^\uFE0E\uFE0F])[\uFE0E\uFE0F]/g, '$1')).length;
    if (length < 8 || length > 72) errors[field] = 'Use 8 to 72 characters.';
  }

  if (!errors.newPassword) {
    if (new TextEncoder().encode(newPassword).length > 72) {
      errors.newPassword = 'The new password must be at most 72 UTF-8 bytes.';
    } else if (
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword) ||
      !/[^A-Za-z0-9]/.test(newPassword)
    ) {
      errors.newPassword =
        'Include an uppercase letter, a lowercase letter, a number, and a special character.';
    } else if (newPassword === currentPassword) {
      errors.newPassword = 'Choose a password different from your temporary password.';
    }
  }

  if (!errors.confirmPassword && confirmPassword !== newPassword) {
    errors.confirmPassword = 'Enter the same password again.';
  }

  return errors;
}
