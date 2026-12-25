import { Typography } from '@mui/material';
import type { HubRow } from '../../api/hub-locations/hubLocationsApi';
import { StatusChip } from '../../ui-component/status-chip/StatusChip';
import type { DataColumn } from '../../ui-component/table/DataTable';
import { formatDate } from '../../utils/formatDate';

export const hubColumns: readonly DataColumn<HubRow>[] = [
  { id: 'code', label: 'Hub Code', value: (hub) => hub.code },
  {
    id: 'name',
    label: 'Hub Name',
    value: (hub) => hub.name,
    minWidth: 150,
    render: (hub) => (
      <Typography variant="body2" fontWeight={650}>
        {hub.name}
      </Typography>
    ),
  },
  { id: 'country', label: 'Country', value: (hub) => hub.city.state.country.name },
  { id: 'state', label: 'State', value: (hub) => hub.city.state.name },
  { id: 'city', label: 'City', value: (hub) => hub.city.name },
  { id: 'address', label: 'Address', minWidth: 175, value: (hub) => hub.address },
  { id: 'postalCode', label: 'PIN Code', value: (hub) => hub.postalCode },
  {
    id: 'status',
    label: 'Status',
    filterOptions: ['Active', 'Inactive'],
    value: (hub) => (hub.isActive ? 'Active' : 'Inactive'),
    render: (hub) => <StatusChip active={hub.isActive} />,
  },
  {
    id: 'createdAt',
    label: 'Created Date',
    value: (hub) => hub.createdAt,
    filterValue: (hub) => `${formatDate(hub.createdAt)} ${hub.createdAt}`,
    render: (hub) => formatDate(hub.createdAt),
  },
];
