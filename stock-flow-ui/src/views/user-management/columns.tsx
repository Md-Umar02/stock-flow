import { Chip } from '@mui/material';
import type { UserRow } from '../../api/users/usersApi';
import type { DataColumn } from '../../ui-component/table/DataTable';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

function displayCreatedDate(row: UserRow) {
  const date = new Date(row.createdAt);
  return Number.isNaN(date.getTime()) ? '—' : dateFormat.format(date);
}

export const userColumns: readonly DataColumn<UserRow>[] = [
  { id: 'employeeId', label: 'Employee ID', value: (row) => row.employeeId },
  { id: 'name', label: 'Name', value: (row) => row.name, minWidth: 175 },
  { id: 'email', label: 'Email', value: (row) => row.email, minWidth: 215 },
  { id: 'phoneNumber', label: 'Phone number', value: (row) => row.phoneNumber ?? '' },
  {
    id: 'role',
    label: 'Role',
    value: (row) => row.roles.map((role) => role.displayName).join(', '),
  },
  {
    id: 'companies',
    label: 'Assigned companies',
    value: (row) => row.tenants.map((tenant) => tenant.name).join(', '),
    minWidth: 185,
  },
  {
    id: 'status',
    label: 'Account status',
    filterOptions: ['Active', 'Inactive'],
    value: (row) => (row.isActive ? 'Active' : 'Inactive'),
    render: (row) => (
      <Chip
        size="small"
        variant="outlined"
        color={row.isActive ? 'success' : 'default'}
        label={row.isActive ? 'Active' : 'Inactive'}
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
