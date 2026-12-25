import { Alert, Box, Button, Paper, Snackbar, Stack, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store';
import { loadUsers } from '../../store/slices/users/usersSlice';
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
        <Box
          component="dl"
          sx={{
            m: 0,
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
            gap: { xs: 1, sm: 2 },
          }}
        >
          {[
            { label: 'Total users', count: rows.length },
            { label: 'Active accounts', count: activeUsers },
            { label: 'Inactive accounts', count: rows.length - activeUsers },
          ].map(({ label, count }) => (
            <Paper
              key={label}
              variant="outlined"
              sx={{
                display: 'flex',
                flexDirection: { xs: 'row', sm: 'column' },
                alignItems: { xs: 'center', sm: 'flex-start' },
                justifyContent: 'space-between',
                gap: 1,
                px: { xs: 1.75, sm: 2.5 },
                py: { xs: 1.25, sm: 2 },
                borderBlockStart: '2px solid',
                borderBlockStartColor: 'dashboard.accentBorder',
                boxShadow: (theme) => theme.palette.dashboard.surfaceShadow,
              }}
            >
              <Typography component="dt" variant="body2" color="text.secondary" fontWeight={650}>
                {label}
              </Typography>
              <Typography
                component="dd"
                variant="h6"
                sx={{ m: 0, fontSize: '1.625rem', fontVariantNumeric: 'tabular-nums' }}
              >
                {count}
              </Typography>
            </Paper>
          ))}
        </Box>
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
