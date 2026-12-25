import { Alert, Box, Button, Snackbar, Stack, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { changeHubStatus } from '../../api/hub-locations/hubLocationsApi';
import type { HubRow } from '../../api/hub-locations/hubLocationsApi';
import { useSubmission } from '../../hooks/useSubmission';
import { useAppDispatch, useAppSelector } from '../../store';
import { loadHubs } from '../../store/slices/hubs/hubsSlice';
import { SummaryCards } from '../../ui-component/summary-cards/SummaryCards';
import { DataTable } from '../../ui-component/table/DataTable';
import type { DataColumn } from '../../ui-component/table/DataTable';
import { hubColumns } from './columns';
import { HubDialog } from './HubDialog';

export function HubLocationsPage() {
  const dispatch = useAppDispatch();
  const { rows, summary, status, error } = useAppSelector((state) => state.hubs);
  const [attempt, setAttempt] = useState(0);
  const [dialog, setDialog] = useState<null | { hub?: HubRow }>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const statusUpdate = useSubmission();

  useEffect(() => {
    const request = dispatch(loadHubs());
    return () => request.abort();
  }, [dispatch, attempt]);

  function refresh() {
    setAttempt((previous) => previous + 1);
  }

  const columns: readonly DataColumn<HubRow>[] = [
    ...hubColumns,
    {
      id: 'actions',
      label: 'Actions',
      minWidth: 130,
      render: (hub) => (
        <Stack direction="row" spacing={0.5}>
          <Button
            size="small"
            aria-label={`Edit ${hub.name}`}
            disabled={statusUpdate.pending}
            onClick={() => setDialog({ hub })}
          >
            Edit
          </Button>
          <Button
            size="small"
            aria-label={`${hub.isActive ? 'Deactivate' : 'Activate'} ${hub.name}`}
            disabled={statusUpdate.pending}
            onClick={() =>
              void statusUpdate.submit(async (signal) => {
                const message = await changeHubStatus(hub.id, !hub.isActive, signal);
                if (signal.aborted) return;
                setNotice(message);
                refresh();
              })
            }
          >
            {hub.isActive ? 'Deactivate' : 'Activate'}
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
          Hub Location
        </Typography>
        <Button
          variant="contained"
          disabled={statusUpdate.pending}
          onClick={() => setDialog({})}
          startIcon={
            <Box component="span" aria-hidden="true">
              +
            </Box>
          }
          sx={{ minHeight: 40, px: 2 }}
        >
          Add Hub
        </Button>
      </Stack>
      {summary && (
        <SummaryCards
          items={[
            { label: 'Total Hubs', count: summary.total },
            { label: 'Active Hubs', count: summary.active },
            { label: 'Inactive Hubs', count: summary.inactive },
          ]}
        />
      )}
      {statusUpdate.error && (
        <Alert severity="error" onClose={statusUpdate.clearError}>
          {statusUpdate.error}
        </Alert>
      )}
      <DataTable
        label="Hubs"
        columns={columns}
        rows={rows}
        rowId={(hub) => hub.id}
        loading={status === 'idle' || status === 'loading'}
        error={error}
        emptyMessage="No hubs have been added."
        onRetry={refresh}
        exportFilename="stockflow-hubs.csv"
      />
      {dialog && (
        <HubDialog
          hub={dialog.hub}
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
