import { Alert, Box, Button, Snackbar, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { changeSupplierStatus } from '../../api/suppliers/suppliersApi';
import type { SupplierRow } from '../../api/suppliers/suppliersApi';
import { useSubmission } from '../../hooks/useSubmission';
import { useAppDispatch, useAppSelector } from '../../store';
import { loadSuppliers } from '../../store/slices/suppliers/suppliersSlice';
import { SummaryCards } from '../../ui-component/summary-cards/SummaryCards';
import { DataTable } from '../../ui-component/table/DataTable';
import type { DataColumn } from '../../ui-component/table/DataTable';
import { SupplierDialog } from './SupplierDialog';
import { supplierColumns } from './columns';

export function SuppliersPage() {
  const dispatch = useAppDispatch();
  const { rows, summary, status, error } = useAppSelector((state) => state.suppliers);
  const [attempt, setAttempt] = useState(0);
  const [dialog, setDialog] = useState<null | { supplier?: SupplierRow }>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const action = useSubmission();

  useEffect(() => {
    const request = dispatch(loadSuppliers());
    return () => request.abort();
  }, [dispatch, attempt]);

  const refresh = () => setAttempt((value) => value + 1);
  const filteredRows = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return rows.filter((supplier) => {
      const matchesSearch =
        !term ||
        [supplier.supplierCode, supplier.supplierName, supplier.phoneNumber].some((value) =>
          value.toLocaleLowerCase().includes(term),
        );
      const matchesStatus =
        statusFilter === 'All' || (statusFilter === 'Active') === supplier.isActive;
      return matchesSearch && matchesStatus;
    });
  }, [rows, search, statusFilter]);

  const columns: readonly DataColumn<SupplierRow>[] = [
    ...supplierColumns,
    {
      id: 'actions',
      label: 'Actions',
      minWidth: 160,
      render: (supplier) => (
        <Stack direction="row" spacing={0.5}>
          <Button
            size="small"
            aria-label={`Edit ${supplier.supplierName}`}
            disabled={action.pending}
            onClick={() => setDialog({ supplier })}
          >
            Edit
          </Button>
          <Button
            size="small"
            aria-label={`${supplier.isActive ? 'Deactivate' : 'Activate'} ${supplier.supplierName}`}
            disabled={action.pending}
            onClick={() => {
              const nextActive = !supplier.isActive;
              if (
                !window.confirm(
                  `${nextActive ? 'Activate' : 'Deactivate'} ${supplier.supplierName}?`,
                )
              )
                return;
              void action.submit(async (signal) => {
                const message = await changeSupplierStatus(supplier.id, nextActive, signal);
                if (!signal.aborted) {
                  setNotice(message);
                  refresh();
                }
              });
            }}
          >
            {supplier.isActive ? 'Deactivate' : 'Activate'}
          </Button>
        </Stack>
      ),
    },
  ];

  return (
    <>
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={2}
        useFlexGap
        flexWrap="wrap"
      >
        <Typography variant="h1" sx={{ fontSize: { xs: '1.75rem', sm: '2rem' } }}>
          Supplier Management
        </Typography>
        <Button
          variant="contained"
          disabled={action.pending}
          onClick={() => setDialog({})}
          startIcon={
            <Box component="span" aria-hidden="true">
              +
            </Box>
          }
          sx={{ minHeight: 40, px: 2 }}
        >
          Add Supplier
        </Button>
      </Stack>
      {summary && (
        <SummaryCards
          items={[
            { label: 'Total Suppliers', count: summary.total },
            { label: 'Active Suppliers', count: summary.active },
            { label: 'Inactive Suppliers', count: summary.inactive },
          ]}
        />
      )}
      {action.error && (
        <Alert severity="error" onClose={action.clearError}>
          {action.error}
        </Alert>
      )}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
        <TextField
          label="Search suppliers"
          placeholder="Code, name or phone number"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          fullWidth
        />
        <TextField
          select
          label="Status"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          sx={{ minWidth: { sm: 180 } }}
          slotProps={{ select: { native: true } }}
        >
          <option value="All">All statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </TextField>
      </Stack>
      <DataTable
        key={`${search}:${statusFilter}`}
        label="Suppliers"
        columns={columns}
        rows={filteredRows}
        rowId={(supplier) => supplier.id}
        loading={status === 'idle' || status === 'loading'}
        error={error}
        emptyMessage="No suppliers have been added."
        onRetry={refresh}
        exportFilename="stockflow-suppliers.csv"
      />
      {dialog && (
        <SupplierDialog
          supplier={dialog.supplier}
          onClose={() => setDialog(null)}
          onSaved={(message) => {
            setDialog(null);
            setNotice(message);
            refresh();
          }}
        />
      )}
      <Snackbar open={Boolean(notice)} autoHideDuration={5000} onClose={() => setNotice(null)}>
        <Alert severity="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      </Snackbar>
    </>
  );
}
