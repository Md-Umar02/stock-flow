import {
  Alert,
  Button,
  Checkbox,
  FormControlLabel,
  LinearProgress,
  Paper,
  Popover,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TableSortLabel,
  TextField,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import type { Key, ReactNode } from 'react';

type CellValue = string | number;

export interface DataColumn<Row> {
  id: string;
  label: string;
  value?: (row: Row) => CellValue;
  render?: (row: Row) => ReactNode;
  filterValue?: (row: Row) => CellValue;
  filterOptions?: readonly string[];
  minWidth?: number;
}

interface DataTableProps<Row> {
  label: string;
  columns: readonly DataColumn<Row>[];
  rows: readonly Row[];
  rowId: (row: Row) => Key;
  loading: boolean;
  error: string | null;
  emptyMessage: string;
  onRetry: () => void;
  exportFilename?: string;
  onRowClick?: (row: Row) => void;
  rowLabel?: (row: Row) => string;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

function csvField(value: CellValue) {
  const text = String(value);
  const safe = /^[\t\r\n]|^\s*[=+@-]/u.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

function exportCsv<Row>(
  filename: string,
  rows: readonly Row[],
  columns: readonly DataColumn<Row>[],
) {
  const header = columns.map((column) => csvField(column.label)).join(',');
  const lines = rows.map((row) =>
    columns.map((column) => csvField(column.value?.(row) ?? '')).join(','),
  );
  const url = URL.createObjectURL(
    new Blob(['\uFEFF', [header, ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DataTable<Row>({
  label,
  columns,
  rows,
  rowId,
  loading,
  error,
  emptyMessage,
  onRetry,
  exportFilename,
  onRowClick,
  rowLabel,
}: DataTableProps<Row>) {
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<{ id: string; direction: 'asc' | 'desc' }>();
  const [hidden, setHidden] = useState<string[]>([]);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const visible = columns.filter((column) => !hidden.includes(column.id));
  const results = rows.filter((row) =>
    visible.every((column) => {
      const query = filters[column.id]?.trim().toLocaleLowerCase();
      if (!query || !column.value) return true;
      const value = String((column.filterValue ?? column.value)(row)).toLocaleLowerCase();
      return column.filterOptions ? value === query : value.includes(query);
    }),
  );
  const sortValue = visible.find((column) => column.id === sort?.id)?.value;
  if (sort && sortValue) {
    const direction = sort.direction === 'asc' ? 1 : -1;
    results.sort(
      (first, second) =>
        direction * collator.compare(String(sortValue(first)), String(sortValue(second))),
    );
  }
  const currentPage = Math.min(page, Math.max(0, Math.ceil(results.length / pageSize) - 1));
  const pageRows = results.slice(currentPage * pageSize, (currentPage + 1) * pageSize);

  function handleColumnVisibility(id: string) {
    setHidden((previous) =>
      previous.includes(id) ? previous.filter((value) => value !== id) : [...previous, id],
    );
    setFilters((previous) => ({ ...previous, [id]: '' }));
    if (sort?.id === id) setSort(undefined);
    setPage(0);
  }

  return (
    <Paper
      variant="outlined"
      sx={{ minWidth: 0, boxShadow: (theme) => theme.palette.dashboard.surfaceShadow }}
      aria-busy={loading}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        useFlexGap
        flexWrap="wrap"
        spacing={1.5}
        sx={{ px: { xs: 1.5, sm: 2.5 }, py: 2 }}
      >
        <Stack direction="row" spacing={1} alignItems="baseline">
          <Typography component="h2" variant="h6" sx={{ fontSize: '1rem' }}>
            {label}
          </Typography>
          {!loading && !error && (
            <Typography variant="body2" color="text.secondary">
              {results.length === rows.length ? rows.length : `${results.length} of ${rows.length}`}
            </Typography>
          )}
        </Stack>
        <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1}>
          <Button
            variant="outlined"
            aria-haspopup="dialog"
            aria-expanded={Boolean(anchor)}
            onClick={(event) => setAnchor(event.currentTarget)}
          >
            Manage columns
          </Button>
          <Popover
            open={Boolean(anchor)}
            anchorEl={anchor}
            onClose={() => setAnchor(null)}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
            slotProps={{ paper: { role: 'dialog', 'aria-label': 'Manage columns' } }}
          >
            <Stack sx={{ px: 2, py: 1 }}>
              {columns.map((column) => (
                <FormControlLabel
                  key={column.id}
                  label={column.label}
                  control={
                    <Checkbox
                      checked={!hidden.includes(column.id)}
                      disabled={visible.length === 1 && visible[0].id === column.id}
                      onChange={() => handleColumnVisibility(column.id)}
                    />
                  }
                />
              ))}
            </Stack>
          </Popover>
          {exportFilename && (
            <Button
              variant="outlined"
              disabled={
                loading ||
                Boolean(error) ||
                !results.length ||
                !visible.some((column) => column.value)
              }
              onClick={() =>
                exportCsv(
                  exportFilename,
                  results,
                  visible.filter((column) => column.value),
                )
              }
            >
              Export CSV
            </Button>
          )}
        </Stack>
      </Stack>
      {loading && <LinearProgress aria-label={`Loading ${label}`} />}
      {error && (
        <Alert
          severity="error"
          sx={{ mx: 2, mb: 2 }}
          action={
            <Button color="inherit" onClick={onRetry}>
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
      )}
      <TableContainer
        sx={{
          overflowX: 'auto',
          borderTop: 1,
          borderColor: 'divider',
          '&:focus-visible': {
            outline: (theme) => `2px solid ${theme.palette.primary.main}`,
            outlineOffset: -2,
          },
        }}
        role="region"
        aria-label={`${label} table`}
        tabIndex={0}
      >
        <Table size="small" aria-label={label}>
          <TableHead sx={{ bgcolor: 'dashboard.tableHeader' }}>
            <TableRow>
              {visible.map((column) => {
                const sorted = sort?.id === column.id;
                return (
                  <TableCell
                    key={column.id}
                    scope="col"
                    sortDirection={sorted ? sort.direction : false}
                    sx={{
                      minWidth: column.minWidth ?? 96,
                      verticalAlign: 'top',
                      px: { xs: 1, xl: 1.5 },
                      py: 1,
                      fontSize: '0.8125rem',
                      fontWeight: 650,
                      borderColor: 'divider',
                    }}
                  >
                    {column.value ? (
                      <Stack spacing={1}>
                        <TableSortLabel
                          active={sorted}
                          direction={sorted ? sort.direction : 'asc'}
                          sx={{ minHeight: 24, alignItems: 'center' }}
                          onClick={() => {
                            setSort({
                              id: column.id,
                              direction: sorted && sort.direction === 'asc' ? 'desc' : 'asc',
                            });
                            setPage(0);
                          }}
                        >
                          {column.label}
                        </TableSortLabel>
                        <TextField
                          size="small"
                          fullWidth
                          placeholder={column.filterOptions ? undefined : 'Search'}
                          select={Boolean(column.filterOptions)}
                          slotProps={
                            column.filterOptions
                              ? {
                                  select: {
                                    native: true,
                                    inputProps: { 'aria-label': `Filter ${column.label}` },
                                  },
                                }
                              : { htmlInput: { 'aria-label': `Filter ${column.label}` } }
                          }
                          value={filters[column.id] ?? ''}
                          onChange={(event) => {
                            setFilters({ ...filters, [column.id]: event.target.value });
                            setPage(0);
                          }}
                          sx={{ '& .MuiInputBase-input': { fontSize: '0.8125rem', py: 0.8 } }}
                        >
                          {column.filterOptions && [
                            <option key="" value="">
                              All
                            </option>,
                            ...column.filterOptions.map((option) => (
                              <option key={option}>{option}</option>
                            )),
                          ]}
                        </TextField>
                      </Stack>
                    ) : (
                      column.label
                    )}
                  </TableCell>
                );
              })}
            </TableRow>
          </TableHead>
          <TableBody>
            {!error &&
              pageRows.map((row) => (
                <TableRow
                  key={rowId(row)}
                  hover={Boolean(onRowClick)}
                  tabIndex={onRowClick ? 0 : undefined}
                  aria-label={onRowClick ? (rowLabel?.(row) ?? `Open ${label} details`) : undefined}
                  onClick={
                    onRowClick
                      ? (event) => {
                          const target = event.target;
                          if (
                            target instanceof Element &&
                            target.closest(
                              'button,a,input,select,textarea,[role="button"],[role="checkbox"],[role="link"]',
                            )
                          )
                            return;
                          onRowClick(row);
                        }
                      : undefined
                  }
                  onKeyDown={
                    onRowClick
                      ? (event) => {
                          if (
                            (event.key === 'Enter' || event.key === ' ') &&
                            event.target === event.currentTarget
                          ) {
                            event.preventDefault();
                            onRowClick(row);
                          }
                        }
                      : undefined
                  }
                  sx={onRowClick ? { cursor: 'pointer' } : undefined}
                >
                  {visible.map((column) => (
                    <TableCell
                      key={column.id}
                      sx={{
                        py: 1.5,
                        px: { xs: 1, xl: 1.5 },
                        borderColor: 'divider',
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {column.render
                        ? column.render(row)
                        : String(column.value?.(row) ?? '') || '—'}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            {!loading && !error && !results.length && (
              <TableRow>
                <TableCell colSpan={visible.length} align="center" sx={{ py: 4 }}>
                  <Typography color="text.secondary">
                    {rows.length ? 'No rows match the filters.' : emptyMessage}
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      {!error && (
        <TablePagination
          component="div"
          count={results.length}
          page={currentPage}
          rowsPerPage={pageSize}
          rowsPerPageOptions={[10, 25, 50]}
          onPageChange={(_, next) => setPage(next)}
          onRowsPerPageChange={(event) => {
            setPageSize(Number(event.target.value));
            setPage(0);
          }}
          sx={{
            color: 'text.secondary',
            '& .MuiTablePagination-toolbar': {
              minHeight: 58,
              px: { xs: 1, sm: 2 },
              flexWrap: 'wrap',
              rowGap: 0.5,
            },
            '& .MuiTablePagination-actions': { ml: { xs: 0.5, sm: 2 } },
          }}
        />
      )}
    </Paper>
  );
}
