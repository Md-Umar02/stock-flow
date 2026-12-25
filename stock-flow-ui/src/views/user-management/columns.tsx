import { Typography } from '@mui/material';
import type { UserRow } from '../../api/users/usersApi';
import { StatusChip } from '../../ui-component/status-chip/StatusChip';
import type { DataColumn } from '../../ui-component/table/DataTable';
import { formatDate } from '../../utils/formatDate';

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
    render: (row) => <StatusChip active={row.isActive} />,
  },
  {
    id: 'createdAt',
    label: 'Created date',
    value: (row) => row.createdAt,
    filterValue: (row) => `${formatDate(row.createdAt)} ${row.createdAt}`,
    render: (row) => formatDate(row.createdAt),
  },
];
