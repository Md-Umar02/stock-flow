import { Alert, Button, Snackbar, Stack, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store';
import { loadUsers } from '../../store/slices/users/usersSlice';
import { DataTable } from '../../ui-component/table/DataTable';
import { AddUserDialog, TemporaryPasswordDialog } from './AddUserDialog';
import { userColumns } from './columns';

export function UserManagementPage() {
  const dispatch = useAppDispatch();
  const { rows, status, error } = useAppSelector((state) => state.users);
  const [addOpen, setAddOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [password, setPassword] = useState<string | null>(null);

  useEffect(() => {
    const request = dispatch(loadUsers());
    return () => request.abort();
  }, [dispatch]);

  return (
    <>
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        spacing={2}
        useFlexGap
        flexWrap="wrap"
      >
        <Typography variant="h1">User Management</Typography>
        <Button variant="contained" onClick={() => setAddOpen(true)}>
          Add User
        </Button>
      </Stack>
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
            setNotice(result.message);
            setPassword(result.temporaryPassword ?? null);
            void dispatch(loadUsers());
          }}
        />
      )}
      {password && (
        <TemporaryPasswordDialog password={password} onClose={() => setPassword(null)} />
      )}
      <Snackbar open={Boolean(notice)} autoHideDuration={5000} onClose={() => setNotice(null)}>
        <Alert severity="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      </Snackbar>
    </>
  );
}
