import { Button, Stack, Typography } from '@mui/material';
import { useSubmission } from '../hooks/useSubmission';
import { signOut } from '../store/session';

export function SignOutButton() {
  const { pending, error, submit } = useSubmission();

  return (
    <Stack sx={{ flexShrink: 0, alignItems: 'end' }}>
      <Button disabled={pending} onClick={() => void submit(signOut)}>
        Sign out
      </Button>
      {error && (
        <Typography role="alert" variant="caption" color="error" sx={{ maxWidth: 160 }}>
          {error}
        </Typography>
      )}
    </Stack>
  );
}
