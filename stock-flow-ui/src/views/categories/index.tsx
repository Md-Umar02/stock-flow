import { Alert, Box, Button, Snackbar, Stack, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { changeCategoryStatus } from '../../api/categories/categoriesApi';
import type { CategoryRow } from '../../api/categories/categoriesApi';
import { useSubmission } from '../../hooks/useSubmission';
import { useAppDispatch, useAppSelector } from '../../store';
import { loadCategories } from '../../store/slices/categories/categoriesSlice';
import { SummaryCards } from '../../ui-component/summary-cards/SummaryCards';
import { DataTable } from '../../ui-component/table/DataTable';
import type { DataColumn } from '../../ui-component/table/DataTable';
import { categoryColumns } from './columns';
import { CategoryDialog } from './CategoryDialog';
export function CategoriesPage() {
  const dispatch = useAppDispatch(); const { rows, summary, status, error } = useAppSelector((state) => state.categories); const [attempt, setAttempt] = useState(0); const [dialog, setDialog] = useState<null | { category?: CategoryRow }>(null); const [notice, setNotice] = useState<string | null>(null); const action = useSubmission();
  useEffect(() => { const request = dispatch(loadCategories()); return () => request.abort(); }, [dispatch, attempt]);
  const refresh = () => setAttempt((value) => value + 1);
  const columns: readonly DataColumn<CategoryRow>[] = [...categoryColumns, { id: 'actions', label: 'Actions', minWidth: 150, render: (row) => <Stack direction="row" spacing={0.5}><Button size="small" disabled={action.pending} onClick={() => setDialog({ category: row })}>Edit</Button><Button size="small" disabled={action.pending} onClick={() => { if (!window.confirm(`${row.isActive ? 'Deactivate' : 'Activate'} ${row.name}? This affects both companies.`)) return; void action.submit(async (signal) => { const message = await changeCategoryStatus(row.id, !row.isActive, signal); if (!signal.aborted) { setNotice(message); refresh(); } }); }}>{row.isActive ? 'Deactivate' : 'Activate'}</Button></Stack> }];
  return <><Stack direction="row" justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={2} useFlexGap flexWrap="wrap"><Typography variant="h1" sx={{ fontSize: { xs: '1.75rem', sm: '2rem' } }}>Category Management</Typography><Button variant="contained" disabled={action.pending} onClick={() => setDialog({})} startIcon={<Box component="span" aria-hidden="true">+</Box>}>Add Category</Button></Stack>{summary && <SummaryCards items={[{ label: 'Total Categories', count: summary.total }, { label: 'Active Categories', count: summary.active }, { label: 'Inactive Categories', count: summary.inactive }]} />}{action.error && <Alert severity="error" onClose={action.clearError}>{action.error}</Alert>}<DataTable label="Categories" columns={columns} rows={rows} rowId={(row) => row.id} loading={status === 'idle' || status === 'loading'} error={error} emptyMessage="No categories have been added." onRetry={refresh} exportFilename="stockflow-categories.csv" />{dialog && <CategoryDialog category={dialog.category} onClose={() => setDialog(null)} onSaved={(message) => { setDialog(null); setNotice(message); refresh(); }} />}<Snackbar open={Boolean(notice)} autoHideDuration={5000} onClose={() => setNotice(null)}><Alert severity="success" onClose={() => setNotice(null)}>{notice}</Alert></Snackbar></>;
}
