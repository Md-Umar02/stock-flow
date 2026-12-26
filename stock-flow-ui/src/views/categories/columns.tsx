import { Typography } from '@mui/material';
import type { CategoryRow } from '../../api/categories/categoriesApi';
import { StatusChip } from '../../ui-component/status-chip/StatusChip';
import type { DataColumn } from '../../ui-component/table/DataTable';
import { formatDate } from '../../utils/formatDate';
export const categoryColumns: readonly DataColumn<CategoryRow>[] = [
  { id: 'name', label: 'Category Name', value: (row) => row.name, minWidth: 160, render: (row) => <Typography variant="body2" fontWeight={650}>{row.name}</Typography> },
  { id: 'description', label: 'Description', value: (row) => row.description ?? '' },
  { id: 'status', label: 'Status', filterOptions: ['Active', 'Inactive'], value: (row) => row.isActive ? 'Active' : 'Inactive', render: (row) => <StatusChip active={row.isActive} /> },
  { id: 'createdAt', label: 'Created Date', value: (row) => row.createdAt, filterValue: (row) => `${formatDate(row.createdAt)} ${row.createdAt}`, render: (row) => formatDate(row.createdAt) },
  { id: 'updatedAt', label: 'Updated Date', value: (row) => row.updatedAt, filterValue: (row) => `${formatDate(row.updatedAt)} ${row.updatedAt}`, render: (row) => formatDate(row.updatedAt) },
];
