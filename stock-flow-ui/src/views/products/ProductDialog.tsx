import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormHelperText,
  InputLabel,
  LinearProgress,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useEffect, useRef, useState } from 'react';
import type { SubmitEvent } from 'react';
import { fetchCategoryOptions } from '../../api/categories/categoriesApi';
import type { CategoryOption } from '../../api/categories/categoriesApi';
import { createProduct } from '../../api/products/productsApi';
import type { ProductReturnability, ProductSupplierInput } from '../../api/products/productsApi';
import { fetchHubOptions } from '../../api/hub-locations/hubLocationsApi';
import type { HubOption } from '../../api/hub-locations/hubLocationsApi';
import { fetchSupplierOptions } from '../../api/suppliers/suppliersApi';
import type { SupplierOption } from '../../api/suppliers/suppliersApi';
import { useCatalog } from '../../hooks/useCatalog';
import { useSubmission } from '../../hooks/useSubmission';

interface Props {
  onClose: () => void;
  onSaved: (message: string) => void;
}
interface SupplierDraft {
  key: number;
  supplierId: string;
  purchasePrice: string;
  supplierSku: string;
  leadTimeDays: string;
  preferred: boolean;
}
const newSupplier = (key: number): SupplierDraft => ({
  key,
  supplierId: '',
  purchasePrice: '',
  supplierSku: '',
  leadTimeDays: '',
  preferred: false,
});
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PRICE = 9_999_999_999.99;
const MAX_INTEGER = 2_147_483_647;

function CatalogProblem({
  label,
  error,
  retry,
}: {
  label: string;
  error: string;
  retry: () => void;
}) {
  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" onClick={retry}>
          Retry
        </Button>
      }
    >
      Could not load {label}. {error}
    </Alert>
  );
}

export function ProductDialog({ onClose, onSaved }: Props) {
  const theme = useTheme();
  const small = useMediaQuery(theme.breakpoints.down('sm'));
  const { pending, error, submit, clearError } = useSubmission();
  const categories = useCatalog<CategoryOption>(fetchCategoryOptions);
  const hubs = useCatalog<HubOption>(fetchHubOptions);
  const suppliers = useCatalog<SupplierOption>(fetchSupplierOptions);
  const categoryOptions = categories.catalog.status === 'ready' ? categories.catalog.options : [];
  const hubOptions = hubs.catalog.status === 'ready' ? hubs.catalog.options : [];
  const supplierOptions = suppliers.catalog.status === 'ready' ? suppliers.catalog.options : [];
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [returnability, setReturnability] = useState<ProductReturnability | ''>('');
  const [costPrice, setCostPrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [hubId, setHubId] = useState('');
  const [openingStock, setOpeningStock] = useState('');
  const [reorderLevel, setReorderLevel] = useState('');
  const [rows, setRows] = useState<SupplierDraft[]>([newSupplier(1)]);
  const [nextKey, setNextKey] = useState(2);
  const [image, setImage] = useState<File | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const previewRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    void submit(async (signal) => {
      if (!name.trim()) throw new Error('Enter a product name.');
      if (!categoryOptions.some((option) => String(option.id) === categoryId))
        throw new Error('Select an available category.');
      if (returnability !== 'RETURNABLE' && returnability !== 'NON_RETURNABLE')
        throw new Error('Select a returnability option.');
      if (!hubOptions.some((option) => String(option.id) === hubId))
        throw new Error('Select an available hub location.');
      if (
        rows.some((row) => !supplierOptions.some((option) => String(option.id) === row.supplierId))
      )
        throw new Error('Select an available supplier for every supplier row.');
      const ids = rows.map((row) => row.supplierId);
      if (new Set(ids).size !== ids.length)
        throw new Error('A supplier may only be selected once.');
      if (rows.filter((row) => row.preferred).length > 1)
        throw new Error('Only one supplier may be preferred.');
      if (
        rows.some(
          (row) =>
            !/^\d+(\.\d{1,2})?$/.test(row.purchasePrice) || Number(row.purchasePrice) > MAX_PRICE,
        )
      )
        throw new Error('Enter valid supplier purchase prices with at most two decimal places.');
      if (
        rows.some(
          (row) =>
            row.leadTimeDays &&
            (!/^\d+$/.test(row.leadTimeDays) || Number(row.leadTimeDays) > MAX_INTEGER),
        )
      )
        throw new Error('Lead time must be a non-negative whole number.');
      if (
        !/^(?:\d+)(?:\.\d{1,2})?$/.test(costPrice) ||
        Number(costPrice) > MAX_PRICE ||
        !/^(?:\d+)(?:\.\d{1,2})?$/.test(sellingPrice) ||
        Number(sellingPrice) > MAX_PRICE
      )
        throw new Error('Enter valid prices with at most two decimal places.');
      if (
        !/^\d+$/.test(openingStock) ||
        Number(openingStock) > MAX_INTEGER ||
        !/^\d+$/.test(reorderLevel) ||
        Number(reorderLevel) > MAX_INTEGER
      )
        throw new Error('Opening stock and reorder level must be non-negative whole numbers.');
      const supplierFields: ProductSupplierInput[] = rows.map((row) => ({
        supplierId: Number(row.supplierId),
        purchasePrice: Number(row.purchasePrice),
        ...(row.supplierSku.trim() ? { supplierSku: row.supplierSku.trim() } : {}),
        ...(row.leadTimeDays ? { leadTimeDays: Number(row.leadTimeDays) } : {}),
        isPreferred: row.preferred,
      }));
      const message = await createProduct(
        {
          productName: name.trim(),
          ...(description.trim() ? { description: description.trim() } : {}),
          categoryId: Number(categoryId),
          costPrice: Number(costPrice),
          sellingPrice: Number(sellingPrice),
          returnability: returnability as ProductReturnability,
          hubLocationId: Number(hubId),
          openingStock: Number(openingStock),
          reorderLevel: Number(reorderLevel),
          suppliers: supplierFields,
          ...(image ? { image } : {}),
        },
        signal,
      );
      if (!signal.aborted) onSaved(message);
    });
  }

  const catalogBusy =
    categories.catalog.status === 'loading' ||
    hubs.catalog.status === 'loading' ||
    suppliers.catalog.status === 'loading';
  const catalogsFailed =
    categories.catalog.status === 'failed' ||
    hubs.catalog.status === 'failed' ||
    suppliers.catalog.status === 'failed';
  const updateSupplier = (key: number, update: Partial<SupplierDraft>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...update } : row)));

  return (
    <Dialog
      open
      fullWidth
      fullScreen={small}
      maxWidth="md"
      aria-labelledby="product-dialog-title"
      onClose={() => !pending && onClose()}
    >
      <DialogTitle id="product-dialog-title">Add Product</DialogTitle>
      <DialogContent dividers>
        <Stack
          id="product-form"
          component="form"
          spacing={2.5}
          onSubmit={handleSubmit}
          onChange={clearError}
          sx={{ pt: 1 }}
        >
          {catalogBusy && <LinearProgress aria-label="Loading product options" />}
          {categories.catalog.status === 'failed' && (
            <CatalogProblem
              label="categories"
              error={categories.catalog.error}
              retry={categories.retry}
            />
          )}
          {hubs.catalog.status === 'failed' && (
            <CatalogProblem label="hub locations" error={hubs.catalog.error} retry={hubs.retry} />
          )}
          {suppliers.catalog.status === 'failed' && (
            <CatalogProblem
              label="suppliers"
              error={suppliers.catalog.error}
              retry={suppliers.retry}
            />
          )}
          {categories.catalog.status === 'ready' && !categoryOptions.length && (
            <Alert severity="warning">No active categories are available.</Alert>
          )}
          {hubs.catalog.status === 'ready' && !hubOptions.length && (
            <Alert severity="warning">No active hub locations are available.</Alert>
          )}
          {suppliers.catalog.status === 'ready' && !supplierOptions.length && (
            <Alert severity="warning">No active suppliers are available.</Alert>
          )}
          {error && <Alert severity="error">{error}</Alert>}
          <Typography variant="h6">1. Product Information</Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Product Name"
              required
              autoFocus
              fullWidth
              value={name}
              disabled={pending}
              onChange={(e) => setName(e.target.value)}
              inputProps={{ maxLength: 150 }}
            />
            <FormControl required fullWidth disabled={pending || !categoryOptions.length}>
              <InputLabel id="product-category-label">Category</InputLabel>
              <Select
                labelId="product-category-label"
                label="Category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {categoryOptions.map((option) => (
                  <MenuItem key={option.id} value={String(option.id)}>
                    {option.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Description"
              fullWidth
              multiline
              minRows={2}
              value={description}
              disabled={pending}
              onChange={(e) => setDescription(e.target.value)}
            />
            <FormControl required fullWidth disabled={pending}>
              <InputLabel id="product-returnability-label">Returnability</InputLabel>
              <Select
                labelId="product-returnability-label"
                label="Returnability"
                value={returnability}
                onChange={(e) => setReturnability(e.target.value as ProductReturnability)}
              >
                <MenuItem value="RETURNABLE">Returnable</MenuItem>
                <MenuItem value="NON_RETURNABLE">Non-returnable</MenuItem>
              </Select>
            </FormControl>
          </Stack>
          <Typography variant="h6">2. Pricing Information</Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Cost Price"
              required
              type="number"
              fullWidth
              value={costPrice}
              disabled={pending}
              onChange={(e) => setCostPrice(e.target.value)}
              slotProps={{
                htmlInput: { min: 0, max: MAX_PRICE, step: '0.01', inputMode: 'decimal' },
              }}
            />
            <TextField
              label="Selling Price"
              required
              type="number"
              fullWidth
              value={sellingPrice}
              disabled={pending}
              onChange={(e) => setSellingPrice(e.target.value)}
              slotProps={{
                htmlInput: { min: 0, max: MAX_PRICE, step: '0.01', inputMode: 'decimal' },
              }}
            />
          </Stack>
          <Typography variant="h6">3. Inventory Information</Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <FormControl required fullWidth disabled={pending || !hubOptions.length}>
              <InputLabel id="product-hub-label">Hub Location</InputLabel>
              <Select
                labelId="product-hub-label"
                label="Hub Location"
                value={hubId}
                onChange={(e) => setHubId(e.target.value)}
              >
                {hubOptions.map((option) => (
                  <MenuItem key={option.id} value={String(option.id)}>
                    {option.name} ({option.code})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              label="Opening Stock"
              required
              type="number"
              fullWidth
              value={openingStock}
              disabled={pending}
              onChange={(e) => setOpeningStock(e.target.value)}
              slotProps={{ htmlInput: { min: 0, max: MAX_INTEGER, step: 1, inputMode: 'numeric' } }}
            />
            <TextField
              label="Reorder Level"
              required
              type="number"
              fullWidth
              value={reorderLevel}
              disabled={pending}
              onChange={(e) => setReorderLevel(e.target.value)}
              slotProps={{ htmlInput: { min: 0, max: MAX_INTEGER, step: 1, inputMode: 'numeric' } }}
            />
          </Stack>
          <Alert severity="info">
            Opening stock becomes available only after manager approval.
          </Alert>
          <Typography variant="h6">4. Supplier Information</Typography>
          {rows.map((row, index) => (
            <Stack
              key={row.key}
              spacing={1.5}
              sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}
            >
              <Typography variant="subtitle2">Supplier {index + 1}</Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <FormControl required fullWidth disabled={pending || !supplierOptions.length}>
                  <InputLabel id={`supplier-label-${row.key}`}>Supplier</InputLabel>
                  <Select
                    labelId={`supplier-label-${row.key}`}
                    label="Supplier"
                    value={row.supplierId}
                    onChange={(e) => updateSupplier(row.key, { supplierId: e.target.value })}
                  >
                    {supplierOptions
                      .filter(
                        (option) =>
                          !rows.some(
                            (other) =>
                              other.key !== row.key && other.supplierId === String(option.id),
                          ),
                      )
                      .map((option) => (
                        <MenuItem key={option.id} value={String(option.id)}>
                          {option.supplierName} ({option.supplierCode})
                        </MenuItem>
                      ))}
                  </Select>
                </FormControl>
                <TextField
                  required
                  label="Purchase Price"
                  type="number"
                  fullWidth
                  value={row.purchasePrice}
                  disabled={pending}
                  onChange={(e) => updateSupplier(row.key, { purchasePrice: e.target.value })}
                  slotProps={{ htmlInput: { min: 0, max: MAX_PRICE, step: '0.01' } }}
                />
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <TextField
                  label="Supplier SKU"
                  fullWidth
                  value={row.supplierSku}
                  disabled={pending}
                  onChange={(e) => updateSupplier(row.key, { supplierSku: e.target.value })}
                  inputProps={{ maxLength: 100 }}
                />
                <TextField
                  label="Lead Time in Days"
                  type="number"
                  fullWidth
                  value={row.leadTimeDays}
                  disabled={pending}
                  onChange={(e) => updateSupplier(row.key, { leadTimeDays: e.target.value })}
                  slotProps={{ htmlInput: { min: 0, max: MAX_INTEGER, step: 1 } }}
                />
                <FormControl fullWidth disabled={pending}>
                  <InputLabel id={`preferred-label-${row.key}`}>Preferred Supplier</InputLabel>
                  <Select
                    labelId={`preferred-label-${row.key}`}
                    label="Preferred Supplier"
                    value={row.preferred ? 'yes' : 'no'}
                    onChange={(e) =>
                      updateSupplier(row.key, { preferred: e.target.value === 'yes' })
                    }
                  >
                    <MenuItem value="no">No</MenuItem>
                    <MenuItem
                      value="yes"
                      disabled={rows.some((other) => other.key !== row.key && other.preferred)}
                    >
                      Yes
                    </MenuItem>
                  </Select>
                  <FormHelperText>Only one supplier can be preferred.</FormHelperText>
                </FormControl>
              </Stack>
              {rows.length > 1 && (
                <Button
                  color="error"
                  sx={{ alignSelf: 'flex-start' }}
                  disabled={pending}
                  onClick={() =>
                    setRows((current) => current.filter((item) => item.key !== row.key))
                  }
                >
                  Remove Supplier
                </Button>
              )}
            </Stack>
          ))}
          <Button
            sx={{ alignSelf: 'flex-start' }}
            disabled={pending || rows.length >= supplierOptions.length}
            onClick={() => {
              setRows((current) => [...current, newSupplier(nextKey)]);
              setNextKey((value) => value + 1);
            }}
          >
            Add Supplier
          </Button>
          <Typography variant="h6">5. Product Image</Typography>
          <Button
            component="label"
            variant="outlined"
            disabled={pending}
            sx={{ alignSelf: 'flex-start' }}
          >
            Choose image
            <input
              hidden
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => {
                const selected = event.target.files?.[0] ?? null;
                event.target.value = '';
                if (!selected) return;
                if (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type)) {
                  setImageError('Choose a JPEG, PNG or WebP image.');
                  return;
                }
                if (selected.size > MAX_IMAGE_BYTES) {
                  setImageError('The image must be 5 MB or smaller.');
                  return;
                }
                setImageError(null);
                if (previewRef.current) URL.revokeObjectURL(previewRef.current);
                previewRef.current = selected ? URL.createObjectURL(selected) : null;
                setPreview(previewRef.current);
                setImage(selected);
              }}
            />
          </Button>
          {imageError && (
            <Alert severity="error" onClose={() => setImageError(null)}>
              {imageError}
            </Alert>
          )}
          {image && (
            <Stack direction="row" spacing={2} alignItems="center">
              {preview && (
                <img
                  src={preview}
                  alt="Selected product preview"
                  style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: 6 }}
                />
              )}
              <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                {image.name}
              </Typography>
              <Button
                disabled={pending}
                onClick={() => {
                  if (previewRef.current) URL.revokeObjectURL(previewRef.current);
                  previewRef.current = null;
                  setPreview(null);
                  setImage(null);
                  setImageError(null);
                }}
              >
                Remove
              </Button>
            </Stack>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button
          type="submit"
          form="product-form"
          variant="contained"
          loading={pending}
          disabled={
            catalogBusy ||
            catalogsFailed ||
            !categoryOptions.length ||
            !hubOptions.length ||
            !supplierOptions.length
          }
        >
          Submit for Approval
        </Button>
      </DialogActions>
    </Dialog>
  );
}
