import { Typography } from '@mui/material';
import type { SupplierRow } from '../../api/suppliers/suppliersApi';
import { StatusChip } from '../../ui-component/status-chip/StatusChip';
import type { DataColumn } from '../../ui-component/table/DataTable';
import { formatDate } from '../../utils/formatDate';

export const supplierColumns: readonly DataColumn<SupplierRow>[] = [
  { id: 'serial', label: 'S.No.', value: (supplier) => supplier.serialNumber },
  { id: 'supplierCode', label: 'Supplier Code', value: (supplier) => supplier.supplierCode },
  {
    id: 'supplierName',
    label: 'Supplier Name',
    minWidth: 150,
    value: (supplier) => supplier.supplierName,
    render: (supplier) => (
      <Typography variant="body2" fontWeight={650}>
        {supplier.supplierName}
      </Typography>
    ),
  },
  {
    id: 'contactPerson',
    label: 'Contact Person',
    value: (supplier) => supplier.contactPerson ?? '',
  },
  { id: 'phoneNumber', label: 'Phone Number', value: (supplier) => supplier.phoneNumber },
  { id: 'email', label: 'Email', minWidth: 160, value: (supplier) => supplier.email ?? '' },
  { id: 'gstNumber', label: 'GST Number', value: (supplier) => supplier.gstNumber ?? '' },
  { id: 'city', label: 'City', value: (supplier) => supplier.city?.name ?? '' },
  {
    id: 'status',
    label: 'Status',
    filterOptions: ['Active', 'Inactive'],
    value: (supplier) => (supplier.isActive ? 'Active' : 'Inactive'),
    render: (supplier) => <StatusChip active={supplier.isActive} />,
  },
  {
    id: 'createdAt',
    label: 'Created Date',
    value: (supplier) => supplier.createdAt,
    filterValue: (supplier) => `${formatDate(supplier.createdAt)} ${supplier.createdAt}`,
    render: (supplier) => formatDate(supplier.createdAt),
  },
];
