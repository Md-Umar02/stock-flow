import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  LinearProgress,
  MenuItem,
  Stack,
  Switch,
  TextField,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { createUser, fetchCompanies, fetchRoles } from '../../api/users/usersApi';
import { useSubmission } from '../../hooks/useSubmission';
import { useCatalog } from '../../hooks/useCatalog';

interface AddUserDialogProps {
  onClose: () => void;
  onCreated: (result: Awaited<ReturnType<typeof createUser>>) => void;
}

const fields = [
  { name: 'employeeId', label: 'Employee ID', maxLength: 50, required: true, type: 'text' },
  { name: 'name', label: 'Name', maxLength: 150, required: true, type: 'text' },
  { name: 'email', label: 'Email', maxLength: 150, required: true, type: 'email' },
  { name: 'phoneNumber', label: 'Phone number', maxLength: 20, required: false, type: 'tel' },
] as const;

export function AddUserDialog({ onClose, onCreated }: AddUserDialogProps) {
  const theme = useTheme();
  const small = useMediaQuery(theme.breakpoints.down('sm'));
  const { pending, error, submit, clearError } = useSubmission();
  const [roleId, setRoleId] = useState<number | ''>('');
  const [isActive, setIsActive] = useState(true);
  const roleCatalog = useCatalog(fetchRoles);
  const companyCatalog = useCatalog(fetchCompanies);
  const roleOptions = roleCatalog.catalog.status === 'ready' ? roleCatalog.catalog.options : [];
  const company =
    companyCatalog.catalog.status === 'ready' && companyCatalog.catalog.options.length === 1
      ? companyCatalog.catalog.options[0]
      : undefined;
  const selectedRole = roleOptions.find((role) => role.id === roleId);
  const rolesAvailable = roleOptions.length > 0;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedRole || !company) return;
    const data = new FormData(event.currentTarget);
    const employeeId = String(data.get('employeeId') ?? '').trim();
    const name = String(data.get('name') ?? '').trim();
    const email = String(data.get('email') ?? '').trim();
    const phoneNumber = String(data.get('phoneNumber') ?? '').trim() || undefined;

    void submit(async (signal) => {
      if (!employeeId || !name) throw new Error('Enter an employee ID and a name.');
      const result = await createUser(
        {
          employeeId,
          name,
          email,
          phoneNumber,
          roleId: selectedRole.id,
          isActive,
        },
        signal,
      );
      if (!signal.aborted) onCreated(result);
    });
  }

  return (
    <Dialog
      open
      fullWidth
      fullScreen={small}
      maxWidth="sm"
      aria-labelledby="add-user-title"
      onClose={() => {
        if (!pending) onClose();
      }}
    >
      <DialogTitle id="add-user-title">Add user</DialogTitle>
      <DialogContent dividers>
        <Stack
          id="add-user-form"
          component="form"
          spacing={2}
          onSubmit={handleSubmit}
          onChange={clearError}
        >
          {roleCatalog.catalog.status === 'loading' && (
            <LinearProgress aria-label="Loading roles" />
          )}
          {roleCatalog.catalog.status === 'failed' && (
            <Alert
              severity="error"
              action={
                <Button color="inherit" onClick={roleCatalog.retry}>
                  Retry
                </Button>
              }
            >
              Could not load roles. {roleCatalog.catalog.error}
            </Alert>
          )}
          {roleCatalog.catalog.status === 'ready' && !rolesAvailable && (
            <Alert severity="warning">There are no roles available to assign.</Alert>
          )}
          {error && <Alert severity="error">{error}</Alert>}
          {fields.map((field) => (
            <TextField
              key={field.name}
              name={field.name}
              label={field.label}
              type={field.type}
              required={field.required}
              disabled={pending}
              autoFocus={field.name === 'employeeId'}
              slotProps={{ htmlInput: { maxLength: field.maxLength } }}
            />
          ))}
          <TextField
            select
            required
            label="Role"
            value={roleId}
            disabled={pending || !rolesAvailable}
            onChange={(event) => setRoleId(Number(event.target.value))}
          >
            {roleOptions.map((role) => (
              <MenuItem key={role.id} value={role.id}>
                {role.displayName}
              </MenuItem>
            ))}
          </TextField>
          {companyCatalog.catalog.status === 'loading' && (
            <LinearProgress aria-label="Loading companies" />
          )}
          {companyCatalog.catalog.status === 'failed' && (
            <Alert
              severity="error"
              action={
                <Button color="inherit" onClick={companyCatalog.retry}>
                  Retry
                </Button>
              }
            >
              Could not load companies. {companyCatalog.catalog.error}
            </Alert>
          )}
          {companyCatalog.catalog.status === 'ready' && !company && (
            <Alert severity="error">User administration requires one active company.</Alert>
          )}
          {company && (
            <TextField
              label="Assigned company"
              value={company.name}
              slotProps={{ input: { readOnly: true } }}
            />
          )}
          <FormControlLabel
            label="Active account"
            control={
              <Switch
                checked={isActive}
                disabled={pending}
                onChange={(event) => setIsActive(event.target.checked)}
              />
            }
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button
          type="submit"
          form="add-user-form"
          variant="contained"
          loading={pending}
          disabled={!selectedRole || !company}
        >
          Create user
        </Button>
      </DialogActions>
    </Dialog>
  );
}
