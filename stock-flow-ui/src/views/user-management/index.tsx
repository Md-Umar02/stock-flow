import { Alert, Box, Button, Snackbar, Stack, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store';
import { loadUsers } from '../../store/slices/users/usersSlice';
import { SummaryCards } from '../../ui-component/summary-cards/SummaryCards';
import { DataTable } from '../../ui-component/table/DataTable';
import { AddUserDialog } from './AddUserDialog';
import { userColumns } from './columns';

export function UserManagementPage() {
  const dispatch = useAppDispatch();
  const { rows, status, error } = useAppSelector((state) => state.users);
  const [addOpen, setAddOpen] = useState(false);
  const [notice, setNotice] = useState<{ message: string; severity: 'success' | 'warning' } | null>(
    null,
  );
  const activeUsers = rows.filter((row) => row.isActive).length;

  useEffect(() => {
    const request = dispatch(loadUsers());
    return () => request.abort();
  }, [dispatch]);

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
          User Management
        </Typography>
        <Button
          variant="contained"
          onClick={() => setAddOpen(true)}
          startIcon={
            <Box component="span" aria-hidden="true">
              +
            </Box>
          }
          sx={{ minHeight: 40, px: 2 }}
        >
          Add User
        </Button>
      </Stack>
      {status === 'succeeded' && (
        <SummaryCards
          items={[
            { label: 'Total users', count: rows.length },
            { label: 'Active accounts', count: activeUsers },
            { label: 'Inactive accounts', count: rows.length - activeUsers },
          ]}
        />
      )}
      <DataTable
        label="Users"
        columns={userColumns}
        rows={rows}
        rowId={(row) => row.id}
        loading={status === 'idle' || status === 'loading'}
        error={error}
        emptyMessage="No users have been added."
        onRetry={() => {
          void dispatch(loadUsers());
        }}
        exportFilename="stockflow-users.csv"
      />
      {addOpen && (
        <AddUserDialog
          onClose={() => setAddOpen(false)}
          onCreated={(result) => {
            setAddOpen(false);
            setNotice({
              message: result.message,
              severity: result.emailDeliveryStatus === 'ACCEPTED' ? 'success' : 'warning',
            });
            void dispatch(loadUsers());
          }}
        />
      )}
      <Snackbar open={Boolean(notice)} autoHideDuration={5000} onClose={() => setNotice(null)}>
        <Alert severity={notice?.severity} onClose={() => setNotice(null)}>
          {notice?.message}
        </Alert>
      </Snackbar>
    </>
  );
}
