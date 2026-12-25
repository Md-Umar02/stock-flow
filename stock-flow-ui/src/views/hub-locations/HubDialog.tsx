import {
  Alert,
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  LinearProgress,
  Stack,
  Switch,
  TextField,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useMemo, useState } from 'react';
import type { SubmitEvent } from 'react';
import { saveHub } from '../../api/hub-locations/hubLocationsApi';
import type { HubRow } from '../../api/hub-locations/hubLocationsApi';
import { fetchCities, fetchCountries, fetchStates } from '../../api/locations/locationsApi';
import type { LocationOption } from '../../api/locations/locationsApi';
import { useCatalog } from '../../hooks/useCatalog';
import { useSubmission } from '../../hooks/useSubmission';

interface HubDialogProps {
  hub?: HubRow;
  onClose: () => void;
  onSaved: (message: string) => void;
}

function CatalogError({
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
        <Button onClick={retry} color="inherit">
          Retry
        </Button>
      }
    >
      Could not load {label}. {error}
    </Alert>
  );
}

export function HubDialog({ hub, onClose, onSaved }: HubDialogProps) {
  const theme = useTheme();
  const small = useMediaQuery(theme.breakpoints.down('sm'));
  const { pending, error, submit, clearError } = useSubmission();
  const [stateId, setStateId] = useState<number | null>(hub?.city.state.id ?? null);
  const [cityId, setCityId] = useState<number | null>(hub?.cityId ?? null);
  const [isActive, setIsActive] = useState(hub?.isActive ?? true);

  const countries = useCatalog(fetchCountries);
  const india =
    countries.catalog.status === 'ready'
      ? countries.catalog.options.find(({ isoCode }) => isoCode === 'IN')
      : undefined;
  const countryId = india?.id;
  const loadStates = useMemo(
    () =>
      countryId === undefined ? null : (signal: AbortSignal) => fetchStates(countryId, signal),
    [countryId],
  );
  const states = useCatalog(loadStates);
  const stateOptions = states.catalog.status === 'ready' ? states.catalog.options : [];
  const selectedState = stateOptions.find(({ id }) => id === stateId) ?? null;
  const activeStateId = selectedState?.id;
  const loadCities = useMemo(
    () =>
      activeStateId === undefined
        ? null
        : (signal: AbortSignal) => fetchCities(activeStateId, signal),
    [activeStateId],
  );
  const cities = useCatalog(loadCities);
  const cityOptions = cities.catalog.status === 'ready' ? cities.catalog.options : [];
  const selectedCity = cityOptions.find(({ id }) => id === cityId) ?? null;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCity) return;
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get('name') ?? '').trim();
    const code = String(fields.get('code') ?? '').trim();
    const postalCode = String(fields.get('postalCode') ?? '');
    const address = String(fields.get('address') ?? '').trim();

    void submit(async (signal) => {
      if (!name || !code || !address) throw new Error('Enter the hub name, code and address.');
      if (!/^[0-9]{6}$/.test(postalCode)) throw new Error('Enter a six-digit PIN code.');
      const message = await saveHub(
        hub?.id,
        { name, code, postalCode, address, cityId: selectedCity.id, isActive },
        signal,
      );
      if (!signal.aborted) onSaved(message);
    });
  }

  return (
    <Dialog
      open
      fullWidth
      fullScreen={small}
      maxWidth="sm"
      aria-labelledby="hub-dialog-title"
      onClose={() => {
        if (!pending) onClose();
      }}
    >
      <DialogTitle id="hub-dialog-title">{hub ? 'Edit Hub' : 'Add Hub'}</DialogTitle>
      <DialogContent dividers>
        <Stack
          id="hub-form"
          component="form"
          spacing={2}
          onSubmit={handleSubmit}
          onChange={clearError}
        >
          {countries.catalog.status === 'loading' && (
            <LinearProgress aria-label="Loading country" />
          )}
          {countries.catalog.status === 'failed' && (
            <CatalogError label="country" error={countries.catalog.error} retry={countries.retry} />
          )}
          {countries.catalog.status === 'ready' && !india && (
            <Alert severity="warning">India is unavailable in the location master.</Alert>
          )}
          {states.catalog.status === 'failed' && (
            <CatalogError label="states" error={states.catalog.error} retry={states.retry} />
          )}
          {cities.catalog.status === 'failed' && (
            <CatalogError label="cities" error={cities.catalog.error} retry={cities.retry} />
          )}
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            autoFocus
            required
            name="name"
            label="Hub Name"
            defaultValue={hub?.name}
            disabled={pending}
            slotProps={{ htmlInput: { maxLength: 150 } }}
          />
          <TextField
            required
            name="code"
            label="Hub Code"
            defaultValue={hub?.code}
            disabled={pending}
            slotProps={{ htmlInput: { maxLength: 50 } }}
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
            loadingText="Loading states…"
            noOptionsText="No states available"
            disabled={pending || !india || states.catalog.status === 'failed'}
            onChange={(_, option) => {
              setStateId(option?.id ?? null);
              setCityId(null);
              clearError();
            }}
            renderInput={(params) => <TextField {...params} label="State" required />}
          />
          <Autocomplete<LocationOption>
            options={cityOptions}
            value={selectedCity}
            getOptionKey={(option) => option.id}
            getOptionLabel={(option) => option.name}
            loading={cities.catalog.status === 'loading'}
            loadingText="Loading cities…"
            noOptionsText="No cities available for this state"
            disabled={pending || !selectedState || cities.catalog.status === 'failed'}
            onChange={(_, option) => {
              setCityId(option?.id ?? null);
              clearError();
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                label="City"
                required
                helperText={selectedState ? undefined : 'Select a state first'}
              />
            )}
          />
          <TextField
            required
            name="postalCode"
            label="PIN Code"
            defaultValue={hub?.postalCode}
            disabled={pending}
            slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 6, pattern: '[0-9]{6}' } }}
          />
          <TextField
            required
            multiline
            minRows={2}
            name="address"
            label="Address"
            defaultValue={hub?.address}
            disabled={pending}
            slotProps={{ htmlInput: { maxLength: 500 } }}
          />
          <FormControlLabel
            label="Active Status"
            control={
              <Switch
                checked={isActive}
                disabled={pending}
                onChange={(event) => setIsActive(event.target.checked)}
              />
            }
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button
          type="submit"
          form="hub-form"
          variant="contained"
          loading={pending}
          disabled={!selectedCity}
        >
          {hub ? 'Save changes' : 'Create hub'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
