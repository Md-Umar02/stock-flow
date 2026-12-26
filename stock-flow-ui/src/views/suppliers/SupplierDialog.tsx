import {
  Alert,
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  Stack,
  TextField,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useMemo, useState } from 'react';
import type { SubmitEvent } from 'react';
import { saveSupplier } from '../../api/suppliers/suppliersApi';
import type { SupplierFields, SupplierRow } from '../../api/suppliers/suppliersApi';
import { fetchCities, fetchCountries, fetchStates } from '../../api/locations/locationsApi';
import type { LocationOption } from '../../api/locations/locationsApi';
import { useCatalog } from '../../hooks/useCatalog';
import { useSubmission } from '../../hooks/useSubmission';

interface SupplierDialogProps {
  supplier?: SupplierRow;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function SupplierDialog({ supplier, onClose, onSaved }: SupplierDialogProps) {
  const theme = useTheme();
  const small = useMediaQuery(theme.breakpoints.down('sm'));
  const { pending, error, submit, clearError } = useSubmission();
  const countries = useCatalog(fetchCountries);
  const india =
    countries.catalog.status === 'ready'
      ? countries.catalog.options.find(({ isoCode }) => isoCode === 'IN')
      : undefined;
  const [stateId, setStateId] = useState<number | null>(supplier?.city?.state.id ?? null);
  const [cityId, setCityId] = useState<number | null>(supplier?.cityId ?? null);
  const loadStates = useMemo(
    () => (india ? (signal: AbortSignal) => fetchStates(india.id, signal) : null),
    [india],
  );
  const states = useCatalog(loadStates);
  const stateOptions = states.catalog.status === 'ready' ? states.catalog.options : [];
  const selectedState = stateOptions.find(({ id }) => id === stateId) ?? null;
  const loadCities = useMemo(
    () => (selectedState ? (signal: AbortSignal) => fetchCities(selectedState.id, signal) : null),
    [selectedState],
  );
  const cities = useCatalog(loadCities);
  const cityOptions = cities.catalog.status === 'ready' ? cities.catalog.options : [];
  const selectedCity = cityOptions.find(({ id }) => id === cityId) ?? null;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const get = (key: string) => String(values.get(key) ?? '').trim();
    const phone = get('phoneNumber').replace(/[\s()-]/g, '');
    const fields: SupplierFields = {
      supplierCode: get('supplierCode').toUpperCase(),
      supplierName: get('supplierName'),
      phoneNumber: phone,
      contactPerson: get('contactPerson') || null,
      email: get('email') || null,
      gstNumber: get('gstNumber').toUpperCase() || null,
      cityId: selectedCity?.id ?? null,
      address: get('address') || null,
      postalCode: get('postalCode') || null,
    };
    void submit(async (signal) => {
      if (!fields.supplierCode || !fields.supplierName)
        throw new Error('Enter a supplier code and name.');
      if (!/^(?:\+?91)?[0-9]{10}$/.test(phone))
        throw new Error('Enter a valid 10-digit Indian phone number.');
      if (fields.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email))
        throw new Error('Enter a valid email address.');
      if (
        fields.gstNumber &&
        !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(fields.gstNumber)
      )
        throw new Error('Enter a valid GST number.');
      if (fields.postalCode && !/^[0-9]{6}$/.test(fields.postalCode))
        throw new Error('Enter a six-digit postal code.');
      const message = await saveSupplier(supplier?.id, fields, signal);
      if (!signal.aborted) onSaved(message);
    });
  }

  return (
    <Dialog
      open
      fullWidth
      fullScreen={small}
      maxWidth="sm"
      aria-labelledby="supplier-dialog-title"
      onClose={() => {
        if (!pending) onClose();
      }}
    >
      <DialogTitle id="supplier-dialog-title">
        {supplier ? 'Edit Supplier' : 'Add Supplier'}
      </DialogTitle>
      <DialogContent dividers>
        <Stack
          id="supplier-form"
          component="form"
          spacing={2}
          onSubmit={handleSubmit}
          onChange={clearError}
        >
          {countries.catalog.status === 'loading' && (
            <LinearProgress aria-label="Loading country" />
          )}
          {countries.catalog.status === 'failed' && (
            <Alert
              severity="error"
              action={
                <Button onClick={countries.retry} color="inherit">
                  Retry
                </Button>
              }
            >
              Could not load country options. {countries.catalog.error}
            </Alert>
          )}
          {states.catalog.status === 'failed' && (
            <Alert
              severity="error"
              action={
                <Button onClick={states.retry} color="inherit">
                  Retry
                </Button>
              }
            >
              Could not load states. {states.catalog.error}
            </Alert>
          )}
          {cities.catalog.status === 'failed' && (
            <Alert
              severity="error"
              action={
                <Button onClick={cities.retry} color="inherit">
                  Retry
                </Button>
              }
            >
              Could not load cities. {cities.catalog.error}
            </Alert>
          )}
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            autoFocus
            required
            name="supplierCode"
            label="Supplier Code"
            defaultValue={supplier?.supplierCode}
            disabled={pending}
            slotProps={{ htmlInput: { maxLength: 50 } }}
          />
          <TextField
            required
            name="supplierName"
            label="Supplier Name"
            defaultValue={supplier?.supplierName}
            disabled={pending}
            slotProps={{ htmlInput: { maxLength: 150 } }}
          />
          <TextField
            name="contactPerson"
            label="Contact Person"
            defaultValue={supplier?.contactPerson ?? ''}
            disabled={pending}
            slotProps={{ htmlInput: { maxLength: 150 } }}
          />
          <TextField
            required
            name="phoneNumber"
            label="Phone Number"
            defaultValue={supplier?.phoneNumber?.replace(/^91/, '') ?? ''}
            disabled={pending}
            slotProps={{ htmlInput: { inputMode: 'tel', maxLength: 16 } }}
          />
          <TextField
            type="email"
            name="email"
            label="Email"
            defaultValue={supplier?.email ?? ''}
            disabled={pending}
            slotProps={{ htmlInput: { maxLength: 150 } }}
          />
          <TextField
            name="gstNumber"
            label="GST Number"
            defaultValue={supplier?.gstNumber ?? ''}
            disabled={pending}
            slotProps={{ htmlInput: { maxLength: 15 } }}
          />
          <TextField
            label="Country"
            value={india?.name ?? ''}
            slotProps={{ input: { readOnly: true } }}
          />
          <Autocomplete<LocationOption>
            options={stateOptions}
            value={selectedState}
            getOptionKey={(option) => option.id}
            getOptionLabel={(option) => option.name}
            loading={states.catalog.status === 'loading'}
            disabled={pending || !india || states.catalog.status === 'failed'}
            onChange={(_, option) => {
              setStateId(option?.id ?? null);
              setCityId(null);
              clearError();
            }}
            renderInput={(params) => <TextField {...params} label="State" />}
          />
          <Autocomplete<LocationOption>
            options={cityOptions}
            value={selectedCity}
            getOptionKey={(option) => option.id}
            getOptionLabel={(option) => option.name}
            loading={cities.catalog.status === 'loading'}
            disabled={pending || !selectedState || cities.catalog.status === 'failed'}
            onChange={(_, option) => {
              setCityId(option?.id ?? null);
              clearError();
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                label="City"
                helperText={selectedState ? undefined : 'Select a state first'}
              />
            )}
          />
          <TextField
            name="address"
            label="Address"
            multiline
            minRows={2}
            defaultValue={supplier?.address ?? ''}
            disabled={pending}
            slotProps={{ htmlInput: { maxLength: 500 } }}
          />
          <TextField
            name="postalCode"
            label="Postal Code"
            defaultValue={supplier?.postalCode ?? ''}
            disabled={pending}
            slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 6 } }}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" form="supplier-form" variant="contained" loading={pending}>
          {' '}
          {supplier ? 'Save changes' : 'Create supplier'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
