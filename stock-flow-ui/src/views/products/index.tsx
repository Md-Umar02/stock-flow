import { Alert, Box, Button, Snackbar, Stack, Typography } from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import type { ProductListItem } from '../../api/products/productsApi';
import { useAppDispatch, useAppSelector } from '../../store';
import { loadProducts } from '../../store/slices/products/productsSlice';
import { roles } from '../../types/roles';
import { DataTable } from '../../ui-component/table/DataTable';
import { ProductDetailsDialog } from './ProductDetailsDialog';
import { ProductDialog } from './ProductDialog';
import { getProductColumns } from './columns';
import type { ProductTableRow } from './columns';

export function ProductsPage() {
  const dispatch = useAppDispatch();
  const { rows, status, error } = useAppSelector((state) => state.products);
  const roleKeys = useAppSelector((state) => state.auth.roleKeys);
  const { activeTenantId, scopeVersion } = useAppSelector((state) => state.tenants);
  const canManageApproval = roleKeys.includes(roles.manager);
  const canCreate =
    roleKeys.includes(roles.staff) &&
    !roleKeys.includes(roles.admin) &&
    !roleKeys.includes(roles.manager);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selection, setSelection] = useState<{
    product: ProductListItem;
    tenantId: number;
    scopeVersion: number;
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const request = dispatch(loadProducts());
    return () => request.abort();
  }, [dispatch]);

  const tableRows: ProductTableRow[] = rows.map((product, index) => {
    const approved = product.statusTitleKey === 'APPROVED';
    const reorderLevel = approved
      ? product.inventory
          .map((inventory) => `${inventory.hubLocation.name}: ${inventory.reorderLevel}`)
          .join(', ') || '—'
      : 'Awaiting approval';
    return {
      id: product.id,
      serialNumber: index + 1,
      sku: product.sku,
      productName: product.productName,
      category: product.category.name,
      costPrice: product.costPrice,
      sellingPrice: product.sellingPrice,
      currentStock: approved ? String(product.currentStock) : 'Awaiting approval',
      reorderLevel,
      approvalStatus: product.approvalStatus,
    };
  });
  const categories = [...new Set(tableRows.map((row) => row.category))].sort((a, b) =>
    a.localeCompare(b),
  );
  const columns = useMemo(() => getProductColumns(categories), [categories]);

  return (
    <Stack spacing={2.5}>
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={2}
        useFlexGap
        flexWrap="wrap"
      >
        <Box>
          <Typography variant="h1" sx={{ fontSize: { xs: '1.75rem', sm: '2rem' } }}>
            Products
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Manage products, pricing and stock thresholds.
          </Typography>
        </Box>
        {canCreate && (
          <Button
            variant="contained"
            onClick={() => setDialogOpen(true)}
            startIcon={
              <Box component="span" aria-hidden="true">
                +
              </Box>
            }
            sx={{ minHeight: 40, px: 2 }}
          >
            Add Product
          </Button>
        )}
      </Stack>
      <DataTable
        label="Products"
        columns={columns}
        rows={tableRows}
        rowId={(row) => row.id}
        loading={status === 'idle' || status === 'loading'}
        error={error}
        emptyMessage="No products are available to display."
        onRetry={() => void dispatch(loadProducts())}
        exportFilename="stockflow-products.csv"
        onRowClick={
          canManageApproval
            ? (row) => {
                const product = rows.find((item) => item.id === row.id);
                if (product && activeTenantId !== null) {
                  setSelection({ product, tenantId: activeTenantId, scopeVersion });
                }
              }
            : undefined
        }
        rowLabel={(row) => `Open product details for ${row.productName}, SKU ${row.sku}`}
      />
      {canCreate && dialogOpen && (
        <ProductDialog
          onClose={() => setDialogOpen(false)}
          onSaved={(message) => {
            setDialogOpen(false);
            setNotice(message);
            void dispatch(loadProducts());
          }}
        />
      )}
      {canManageApproval &&
        selection &&
        selection.tenantId === activeTenantId &&
        selection.scopeVersion === scopeVersion && (
          <ProductDetailsDialog
            key={`${selection.tenantId}:${selection.product.id}`}
            product={selection.product}
            tenantId={selection.tenantId}
            scopeVersion={selection.scopeVersion}
            canManageApproval={canManageApproval}
            onClose={() => setSelection(null)}
            onMutationSucceeded={(message) => {
              if (selection.tenantId !== activeTenantId || selection.scopeVersion !== scopeVersion)
                return;
              setSelection(null);
              setNotice(message);
              void dispatch(loadProducts());
            }}
            onProductNoLongerPending={async (productId) => {
              try {
                const refreshedRows = await dispatch(loadProducts()).unwrap();
                if (
                  selection.tenantId !== activeTenantId ||
                  selection.scopeVersion !== scopeVersion
                )
                  return;
                const refreshedProduct = refreshedRows.find((product) => product.id === productId);
                if (refreshedProduct) {
                  setSelection({ ...selection, product: refreshedProduct });
                }
              } catch {
                // Product list state exposes refresh failure independently from the mutation error.
              }
            }}
          />
        )}
      <Snackbar open={Boolean(notice)} autoHideDuration={5000} onClose={() => setNotice(null)}>
        <Alert severity="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      </Snackbar>
    </Stack>
  );
}
