import {
  Alert,
  Autocomplete,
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
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { createUser, fetchCompanies, fetchRoles } from '../../api/users/usersApi';
import type { Company } from '../../api/users/usersApi';
import { useSubmission } from '../../hooks/useSubmission';
import { roles } from '../../types/roles';
import { useCatalog } from './useCatalog';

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
  const [companies, setCompanies] = useState<Company[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [companyError, setCompanyError] = useState(false);
  const roleCatalog = useCatalog(fetchRoles);
  const companyCatalog = useCatalog(fetchCompanies);
  const roleOptions = roleCatalog.catalog.status === 'ready' ? roleCatalog.catalog.options : [];
  const companyOptions =
    companyCatalog.catalog.status === 'ready' ? companyCatalog.catalog.options : [];
  const selectedRole = roleOptions.find((role) => role.id === roleId);
  const manager = selectedRole?.titleKey === roles.manager;
  const rolesAvailable = roleOptions.length > 0;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedRole || (manager && !companyOptions.length)) return;
    if (manager && !companies.length) {
      setCompanyError(true);
      event.currentTarget.querySelector<HTMLInputElement>('#assigned-companies')?.focus();
      return;
    }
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
          tenantIds: manager ? companies.map((company) => company.id) : [],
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
            onChange={(event) => {
              const next = Number(event.target.value);
              setRoleId(next);
              if (roleOptions.find((role) => role.id === next)?.titleKey !== roles.manager)
                setCompanies([]);
              setCompanyError(false);
            }}
          >
            {roleOptions.map((role) => (
              <MenuItem key={role.id} value={role.id}>
                {role.displayName}
              </MenuItem>
            ))}
          </TextField>
          {manager && companyCatalog.catalog.status === 'loading' && (
            <LinearProgress aria-label="Loading companies" />
          )}
          {manager && companyCatalog.catalog.status === 'failed' && (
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
          {manager && companyCatalog.catalog.status === 'ready' && (
            <Autocomplete
              multiple
              id="assigned-companies"
              disabled={pending || !companyOptions.length}
              options={companyOptions}
              value={companies}
              getOptionLabel={(company) => company.name}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              onChange={(_, values) => {
                setCompanies(values);
                setCompanyError(false);
                clearError();
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Assigned companies"
                  error={companyError}
                  helperText={
                    !companyOptions.length
                      ? 'No company options are available.'
                      : 'Select at least one company.'
                  }
                />
              )}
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
          disabled={!rolesAvailable || (manager && !companyOptions.length)}
        >
          Create user
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function TemporaryPasswordDialog({
  password,
  onClose,
}: {
  password: string;
  onClose: () => void;
}) {
  return (
    <Dialog
      open
      fullWidth
      maxWidth="xs"
      aria-labelledby="temporary-password-title"
      disableEscapeKeyDown
    >
      <DialogTitle id="temporary-password-title">Temporary password</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Typography>
            Give this password to the new user through a secure channel. They must change it at
            first sign-in.
          </Typography>
          <TextField
            label="Temporary password"
            value={password}
            slotProps={{
              input: { readOnly: true },
              htmlInput: { autoComplete: 'off', spellCheck: false },
            }}
          />
          <Typography color="text.secondary" variant="body2">
            You can view this password here once.
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button autoFocus onClick={onClose}>
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}
