import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { ProductListItem } from '../../api/products/productsApi';
import { useAppDispatch, useAppSelector } from '../../store';
import { StatusChip } from '../../ui-component/status-chip/StatusChip';
import {
  approvePendingProduct,
  clearProductMutationError,
  loadProductApprovalHistory,
  rejectPendingProduct,
} from '../../store/slices/products/productsSlice';
import { formatDate, formatDateTime } from '../../utils/formatDate';

interface Props {
  product: ProductListItem;
  tenantId: number;
  scopeVersion: number;
  canManageApproval: boolean;
  onClose: () => void;
  onMutationSucceeded: (message: string) => void;
  onProductNoLongerPending: (productId: number) => Promise<void>;
}

type Confirmation = 'approve' | 'reject' | null;

const moneyFormat = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function money(value: string) {
  const amount = Number(value);
  return Number.isFinite(amount) ? moneyFormat.format(amount) : value;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack spacing={1.25}>
      <Typography variant="h6" component="h3">
        {title}
      </Typography>
      {children}
    </Stack>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography sx={{ overflowWrap: 'anywhere' }}>{value || '—'}</Typography>
    </Box>
  );
}

export function ProductDetailsDialog({
  product,
  tenantId,
  scopeVersion,
  canManageApproval,
  onClose,
  onMutationSucceeded,
  onProductNoLongerPending,
}: Props) {
  const dispatch = useAppDispatch();
  const history = useAppSelector((state) => state.products.approvalHistory);
  const historyProductId = useAppSelector((state) => state.products.approvalHistoryProductId);
  const historyStatus = useAppSelector((state) => state.products.approvalHistoryStatus);
  const historyError = useAppSelector((state) => state.products.approvalHistoryError);
  const mutationStatus = useAppSelector((state) => state.products.mutationStatus);
  const mutationError = useAppSelector((state) => state.products.mutationError);
  const [confirmation, setConfirmation] = useState<Confirmation>(null);
  const [remarks, setRemarks] = useState('');
  const [remarksError, setRemarksError] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const [requiresRefresh, setRequiresRefresh] = useState(false);
  const pending = product.statusTitleKey === 'PENDING';
  const approved = product.statusTitleKey === 'APPROVED';
  const activeSupplierAvailable = product.suppliers.some(
    (supplier) => supplier.isActive && supplier.supplierIsActive,
  );
  const canApproveOrReject =
    canManageApproval && pending && product.isActive && activeSupplierAvailable && !requiresRefresh;
  const showHistoryLoading = historyProductId === product.id && historyStatus === 'loading';
  const visibleHistory = historyProductId === product.id ? history : null;
  const visibleHistoryError = historyProductId === product.id ? historyError : null;
  const isMutating = mutationStatus === 'loading';
  const titleColor = useMemo(() => {
    if (product.statusTitleKey === 'APPROVED') return 'success';
    if (product.statusTitleKey === 'REJECTED') return 'error';
    return 'warning';
  }, [product.statusTitleKey]);

  useEffect(() => {
    const request = dispatch(
      loadProductApprovalHistory({
        productId: product.id,
        tenantId,
        scopeVersion,
      }),
    );
    return () => request.abort();
  }, [dispatch, product.id, tenantId, scopeVersion]);

  async function confirmMutation() {
    if (!confirmation || isMutating) return;
    if (confirmation === 'reject' && !remarks.trim()) {
      setRemarksError('Enter a rejection reason.');
      return;
    }
    setRemarksError(null);
    const args = { productId: product.id, tenantId, scopeVersion, remarks };
    try {
      const message =
        confirmation === 'approve'
          ? await dispatch(approvePendingProduct(args)).unwrap()
          : await dispatch(rejectPendingProduct(args)).unwrap();
      onMutationSucceeded(message);
    } catch (error: unknown) {
      // The slice stores the backend error and keeps the dialog open for retry.
      if (error instanceof Error && error.message.toLowerCase().includes('pending product')) {
        setRequiresRefresh(true);
        setConfirmation(null);
        setRemarks('');
        await onProductNoLongerPending(product.id);
      }
    }
  }

  function openConfirmation(next: Exclude<Confirmation, null>) {
    dispatch(clearProductMutationError());
    setConfirmation(next);
    setRemarks('');
    setRemarksError(null);
  }

  const dialogTitle = confirmation
    ? confirmation === 'approve'
      ? 'Confirm Product Approval'
      : 'Confirm Product Rejection'
    : 'Product Details';

  return (
    <Dialog
      open
      fullWidth
      maxWidth="md"
      aria-labelledby="product-details-title"
      onClose={() => !isMutating && onClose()}
      scroll="paper"
    >
      <DialogTitle id="product-details-title">
        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2}>
          <Box>
            <Typography component="h2" variant="h6">
              {dialogTitle}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {product.sku}
            </Typography>
          </Box>
          {!confirmation && <Chip label={product.approvalStatus} color={titleColor} size="small" />}
        </Stack>
      </DialogTitle>
      <DialogContent dividers>
        {confirmation ? (
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography>
              <strong>{product.productName}</strong> ({product.sku})
            </Typography>
            {confirmation === 'approve' ? (
              <>
                <Alert severity="info">
                  Are you sure you want to approve this product? Approval will initialize the
                  requested opening stock at the selected hub.
                </Alert>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
                    gap: 2,
                  }}
                >
                  <Detail label="Requested hub" value={product.requestedHubLocation.name} />
                  <Detail
                    label="Requested opening stock"
                    value={String(product.requestedOpeningStock)}
                  />
                  <Detail
                    label="Requested reorder level"
                    value={String(product.requestedReorderLevel)}
                  />
                </Box>
                <TextField
                  label="Remarks (optional)"
                  value={remarks}
                  onChange={(event) => setRemarks(event.target.value)}
                  multiline
                  minRows={2}
                  fullWidth
                  disabled={isMutating}
                />
              </>
            ) : (
              <>
                <Alert severity="warning">
                  Rejecting this product will prevent inventory initialization. The rejection reason
                  will be recorded in approval history.
                </Alert>
                <TextField
                  label="Rejection remarks"
                  value={remarks}
                  onChange={(event) => {
                    setRemarks(event.target.value);
                    if (event.target.value.trim()) setRemarksError(null);
                  }}
                  required
                  error={Boolean(remarksError)}
                  helperText={remarksError}
                  multiline
                  minRows={3}
                  fullWidth
                  disabled={isMutating}
                />
              </>
            )}
            {mutationError && <Alert severity="error">{mutationError}</Alert>}
          </Stack>
        ) : (
          <Stack spacing={2.5} sx={{ pt: 1 }}>
            <Section title="Product Information">
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                {product.imageUrl && !imageFailed ? (
                  <Box
                    component="img"
                    src={product.imageUrl}
                    alt={`${product.productName} product`}
                    onError={() => setImageFailed(true)}
                    sx={{
                      width: 148,
                      height: 148,
                      objectFit: 'contain',
                      borderRadius: 1,
                      border: 1,
                      borderColor: 'divider',
                    }}
                  />
                ) : (
                  <Box
                    sx={{
                      width: 148,
                      height: 148,
                      display: 'grid',
                      placeItems: 'center',
                      bgcolor: 'action.hover',
                      borderRadius: 1,
                      color: 'text.secondary',
                    }}
                  >
                    Image unavailable
                  </Box>
                )}
                <Box
                  sx={{
                    display: 'grid',
                    flex: 1,
                    gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' },
                    gap: 1.5,
                    alignContent: 'start',
                  }}
                >
                  <Detail label="Product name" value={product.productName} />
                  <Detail label="SKU" value={product.sku} />
                  <Detail label="Category" value={product.category.name} />
                  <Detail
                    label="Returnability"
                    value={product.returnability === 'RETURNABLE' ? 'Returnable' : 'Non-returnable'}
                  />
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      Active status
                    </Typography>
                    <Box sx={{ mt: 0.25 }}>
                      <StatusChip active={product.isActive} />
                    </Box>
                  </Box>
                  <Detail label="Created by" value={product.createdBy.name} />
                  <Detail label="Created" value={formatDate(product.createdAt)} />
                  <Detail label="Updated" value={formatDate(product.updatedAt)} />
                </Box>
              </Stack>
              <Detail label="Description" value={product.description ?? '—'} />
            </Section>
            <Divider />
            <Section title="Pricing Information">
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' },
                  gap: 2,
                }}
              >
                <Detail label="Cost price" value={money(product.costPrice)} />
                <Detail label="Selling price" value={money(product.sellingPrice)} />
              </Box>
            </Section>
            <Divider />
            <Section title="Inventory Information">
              {approved ? (
                <>
                  <Detail label="Total current stock" value={String(product.currentStock)} />
                  {product.inventory.length ? (
                    <Table size="small" aria-label="Hub inventory">
                      <TableHead>
                        <TableRow>
                          <TableCell>Hub</TableCell>
                          <TableCell>Current stock</TableCell>
                          <TableCell>Reorder level</TableCell>
                          <TableCell>Status</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {product.inventory.map((item) => (
                          <TableRow key={item.hubLocationId}>
                            <TableCell>{item.hubLocation.name}</TableCell>
                            <TableCell>{item.quantity}</TableCell>
                            <TableCell>{item.reorderLevel}</TableCell>
                            <TableCell>
                              {item.isLowStock ? (
                                <Chip label="Low stock" color="warning" size="small" />
                              ) : (
                                'In stock'
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <Typography color="text.secondary">No hub inventory is available.</Typography>
                  )}
                </>
              ) : (
                <>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
                      gap: 2,
                    }}
                  >
                    <Detail label="Requested hub" value={product.requestedHubLocation.name} />
                    <Detail
                      label="Requested opening stock"
                      value={String(product.requestedOpeningStock)}
                    />
                    <Detail
                      label="Requested reorder level"
                      value={String(product.requestedReorderLevel)}
                    />
                  </Box>
                  <Alert severity={product.statusTitleKey === 'REJECTED' ? 'warning' : 'info'}>
                    {product.statusTitleKey === 'REJECTED'
                      ? 'Inventory has not been initialized for this rejected product.'
                      : 'Inventory will be initialized after manager approval.'}
                  </Alert>
                </>
              )}
            </Section>
            <Divider />
            <Section title="Supplier Information">
              {product.suppliers.length ? (
                <Table size="small" aria-label="Product suppliers">
                  <TableHead>
                    <TableRow>
                      <TableCell>Supplier</TableCell>
                      <TableCell>Code</TableCell>
                      <TableCell>Purchase price</TableCell>
                      <TableCell>Supplier SKU</TableCell>
                      <TableCell>Lead time</TableCell>
                      <TableCell>Preferred</TableCell>
                      <TableCell>Status</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {product.suppliers.map((supplier) => (
                      <TableRow key={supplier.supplierId}>
                        <TableCell>{supplier.supplierName}</TableCell>
                        <TableCell>{supplier.supplierCode || '—'}</TableCell>
                        <TableCell>{money(supplier.purchasePrice)}</TableCell>
                        <TableCell>{supplier.supplierSku || '—'}</TableCell>
                        <TableCell>
                          {supplier.leadTimeDays === null ? '—' : `${supplier.leadTimeDays} days`}
                        </TableCell>
                        <TableCell>{supplier.isPreferred ? 'Preferred' : '—'}</TableCell>
                        <TableCell>
                          {supplier.isActive && supplier.supplierIsActive ? 'Active' : 'Inactive'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <Alert severity="info">No supplier information is available.</Alert>
              )}
            </Section>
            <Divider />
            <Section title="Approval History">
              {showHistoryLoading && (
                <Stack direction="row" spacing={1} alignItems="center">
                  <CircularProgress size={18} />
                  <Typography>Loading approval history…</Typography>
                </Stack>
              )}
              {visibleHistoryError && (
                <Alert
                  severity="error"
                  action={
                    <Button
                      color="inherit"
                      onClick={() =>
                        void dispatch(
                          loadProductApprovalHistory({
                            productId: product.id,
                            tenantId,
                            scopeVersion,
                          }),
                        )
                      }
                    >
                      Retry
                    </Button>
                  }
                >
                  Could not load approval history. {visibleHistoryError}
                </Alert>
              )}
              {!showHistoryLoading &&
                !visibleHistoryError &&
                visibleHistory &&
                !visibleHistory.history.length && (
                  <Typography color="text.secondary">No approval history is available.</Typography>
                )}
              {!showHistoryLoading &&
                !visibleHistoryError &&
                visibleHistory?.history.map((item) => (
                  <Box
                    key={item.id}
                    sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}
                  >
                    <Stack
                      direction={{ xs: 'column', sm: 'row' }}
                      justifyContent="space-between"
                      spacing={1}
                    >
                      <Typography fontWeight={650}>
                        {item.actionType}: {item.previousStatus?.displayName ?? '—'} →{' '}
                        {item.newStatus.displayName}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {formatDateTime(item.createdAt)}
                      </Typography>
                    </Stack>
                    <Typography variant="body2">By {item.actorName}</Typography>
                    {item.remarks && (
                      <Typography variant="body2" color="text.secondary">
                        Remarks: {item.remarks}
                      </Typography>
                    )}
                  </Box>
                ))}
            </Section>
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, flexWrap: 'wrap' }}>
        {confirmation ? (
          <>
            <Button onClick={() => setConfirmation(null)} disabled={isMutating}>
              Cancel
            </Button>
            <Button
              variant="contained"
              color={confirmation === 'reject' ? 'error' : 'primary'}
              onClick={() => void confirmMutation()}
              disabled={isMutating}
            >
              {isMutating
                ? 'Saving…'
                : confirmation === 'approve'
                  ? 'Confirm Approval'
                  : 'Confirm Rejection'}
            </Button>
          </>
        ) : (
          <>
            {canApproveOrReject && (
              <Button
                color="error"
                onClick={() => openConfirmation('reject')}
                disabled={isMutating}
              >
                Reject
              </Button>
            )}
            {canApproveOrReject && (
              <Button
                variant="contained"
                onClick={() => openConfirmation('approve')}
                disabled={isMutating}
              >
                Approve
              </Button>
            )}
            <Button onClick={onClose} disabled={isMutating}>
              Close
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
