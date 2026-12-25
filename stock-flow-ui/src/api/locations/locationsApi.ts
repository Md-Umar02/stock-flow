import { apiClient } from '../client';
import { endpoints } from '../endpoints';

export interface LocationOption {
  id: number;
  name: string;
}

interface CountryOption extends LocationOption {
  isoCode: string;
}

async function fetchOptions<T>(url: string, signal: AbortSignal, params?: Record<string, number>) {
  const { data } = await apiClient.get<{ status: boolean; message: string; data: T[] }>(url, {
    signal,
    params,
  });
  if (data?.status === false) throw new Error(data.message);
  if (data?.status !== true || !Array.isArray(data.data)) {
    throw new Error('StockFlow returned invalid location options.');
  }
  return data.data;
}

export const fetchCountries = (signal: AbortSignal) =>
  fetchOptions<CountryOption>(endpoints.locations.countries, signal);
export const fetchStates = (countryId: number, signal: AbortSignal) =>
  fetchOptions<LocationOption>(endpoints.locations.states, signal, { countryId });
export const fetchCities = (stateId: number, signal: AbortSignal) =>
  fetchOptions<LocationOption>(endpoints.locations.cities, signal, { stateId });
