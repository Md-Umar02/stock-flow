import { Chip, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import type { UserRow } from '../../api/users/usersApi';
import type { DataColumn } from '../../ui-component/table/DataTable';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

function displayCreatedDate(row: UserRow) {
  const date = new Date(row.createdAt);
  return Number.isNaN(date.getTime()) ? '—' : dateFormat.format(date);
}

export const userColumns: readonly DataColumn<UserRow>[] = [
  { id: 'employeeId', label: 'Employee ID', value: (row) => row.employeeId },
  {
    id: 'name',
    label: 'Name',
    value: (row) => row.name,
    minWidth: 112,
    render: (row) => (
      <Typography variant="body2" fontWeight={650}>
        {row.name}
      </Typography>
    ),
  },
  { id: 'email', label: 'Email', value: (row) => row.email, minWidth: 148 },
  {
    id: 'phoneNumber',
    label: 'Phone number',
    value: (row) => row.phoneNumber ?? '',
    minWidth: 110,
  },
  {
    id: 'role',
    label: 'Role',
    value: (row) => row.roles.map((role) => role.displayName).join(', '),
  },
  {
    id: 'companies',
    label: 'Assigned companies',
    value: (row) => row.tenants.map((tenant) => tenant.name).join(', '),
    minWidth: 130,
  },
  {
    id: 'status',
    label: 'Account status',
    filterOptions: ['Active', 'Inactive'],
    value: (row) => (row.isActive ? 'Active' : 'Inactive'),
    render: (row) => (
      <Chip
        size="small"
        label={row.isActive ? 'Active' : 'Inactive'}
        sx={(theme) => ({
          bgcolor: row.isActive
            ? alpha(theme.palette.success.main, 0.09)
            : theme.palette.action.hover,
          color: row.isActive ? theme.palette.success.dark : theme.palette.text.secondary,
          fontWeight: 650,
          '&::before': {
            content: '""',
            width: 6,
            height: 6,
            ml: 1,
            borderRadius: '50%',
            bgcolor: 'currentColor',
          },
          '& .MuiChip-label': { pl: 0.75 },
        })}
      />
    ),
  },
  {
    id: 'createdAt',
    label: 'Created date',
    value: (row) => row.createdAt,
    filterValue: (row) => `${displayCreatedDate(row)} ${row.createdAt}`,
    render: displayCreatedDate,
  },
];
