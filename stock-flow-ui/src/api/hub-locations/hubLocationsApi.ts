import { apiClient } from '../client';
import { endpoints } from '../endpoints';
import type { LocationOption } from '../locations/locationsApi';

export interface HubFields {
  name: string;
  code: string;
  cityId: number;
  address: string;
  postalCode: string;
  isActive: boolean;
}

export interface HubRow extends HubFields {
  id: number;
  createdAt: string;
  city: LocationOption & {
    state: LocationOption & { country: LocationOption };
  };
}

export interface HubSummary {
  total: number;
  active: number;
  inactive: number;
}

interface HubPage {
  rows: HubRow[];
  total: number;
  pageSize: number;
  summary: HubSummary;
}

interface ApiResponse<T> {
  status: boolean;
  message: string;
  data?: T;
}
export interface HubOption {
  id: number;
  name: string;
  code: string;
}
export async function fetchHubOptions(signal: AbortSignal): Promise<HubOption[]> {
  const { data } = await apiClient.get<ApiResponse<HubOption[]>>(endpoints.hubs.dropdown, {
    signal,
  });
  assertSuccess(data);
  if (!Array.isArray(data.data)) throw new Error('StockFlow returned invalid hub options.');
  return data.data;
}

function assertSuccess(response: ApiResponse<unknown>) {
  if (typeof response?.status !== 'boolean' || typeof response.message !== 'string') {
    throw new Error('StockFlow returned an invalid hub location response.');
  }
  if (!response.status) throw new Error(response.message);
}

async function fetchPage(page: number, signal: AbortSignal) {
  const { data } = await apiClient.get<ApiResponse<HubPage>>(endpoints.hubs.list, {
    signal,
    params: { page, pageSize: 100, sortBy: 'createdAt', sortDirection: 'asc' },
  });
  assertSuccess(data);
  const result = data.data;
  if (
    !result ||
    !Array.isArray(result.rows) ||
    !Number.isInteger(result.total) ||
    !Number.isInteger(result.pageSize) ||
    result.pageSize < 1 ||
    !result.summary
  ) {
    throw new Error('StockFlow returned an invalid hub location list.');
  }
  return result;
}

export async function fetchHubs(signal: AbortSignal) {
  // DataTable filters and exports across the full company dataset.
  const firstPage = await fetchPage(1, signal);
  const rows = [...firstPage.rows];
  const pages = Math.ceil(firstPage.total / firstPage.pageSize);
  for (let page = 2; page <= pages; page += 1) {
    rows.push(...(await fetchPage(page, signal)).rows);
  }
  return { rows, summary: firstPage.summary };
}

export async function saveHub(id: number | undefined, fields: HubFields, signal: AbortSignal) {
  const { data } =
    id === undefined
      ? await apiClient.post<ApiResponse<HubRow>>(endpoints.hubs.create, fields, { signal })
      : await apiClient.patch<ApiResponse<HubRow>>(endpoints.hubs.detail(id), fields, { signal });
  assertSuccess(data);
  return data.message;
}

export async function changeHubStatus(id: number, isActive: boolean, signal: AbortSignal) {
  const { data } = await apiClient.patch<ApiResponse<HubRow>>(
    endpoints.hubs.status(id),
    { isActive },
    { signal },
  );
  assertSuccess(data);
  return data.message;
}
