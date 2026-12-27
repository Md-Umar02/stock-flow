import { apiClient } from '../client';
import { endpoints } from '../endpoints';
import type { LocationOption } from '../locations/locationsApi';

export interface SupplierFields {
  supplierCode: string;
  supplierName: string;
  phoneNumber: string;
  contactPerson?: string | null;
  email?: string | null;
  gstNumber?: string | null;
  cityId?: number | null;
  address?: string | null;
  postalCode?: string | null;
}

export interface SupplierRow extends SupplierFields {
  serialNumber: number;
  id: number;
  tenantId: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  city: (LocationOption & { state: LocationOption & { country: LocationOption } }) | null;
}

export interface SupplierSummary {
  total: number;
  active: number;
  inactive: number;
}

interface SupplierList {
  rows: SupplierRow[];
  total: number;
  summary: SupplierSummary;
}
interface ApiResponse<T> {
  status: boolean;
  message: string;
  data?: T;
}
export interface SupplierOption {
  id: number;
  supplierCode: string;
  supplierName: string;
}
export async function fetchSupplierOptions(signal: AbortSignal): Promise<SupplierOption[]> {
  const { data } = await apiClient.get<ApiResponse<SupplierOption[]>>(
    endpoints.suppliers.dropdown,
    { signal },
  );
  assertSuccess(data);
  if (!Array.isArray(data.data)) throw new Error('StockFlow returned invalid supplier options.');
  return data.data;
}

function assertSuccess(response: ApiResponse<unknown>) {
  if (typeof response?.status !== 'boolean' || typeof response.message !== 'string') {
    throw new Error('StockFlow returned an invalid supplier response.');
  }
  if (!response.status) throw new Error(response.message);
}

export async function fetchSuppliers(signal: AbortSignal) {
  const { data } = await apiClient.get<ApiResponse<SupplierList>>(endpoints.suppliers.list, {
    signal,
  });
  assertSuccess(data);
  const result = data.data;
  if (
    !result ||
    !Array.isArray(result.rows) ||
    !Number.isInteger(result.total) ||
    !result.summary
  ) {
    throw new Error('StockFlow returned an invalid supplier list.');
  }
  return {
    rows: result.rows.map((supplier, index) => ({ ...supplier, serialNumber: index + 1 })),
    summary: result.summary,
  };
}

export async function saveSupplier(
  id: number | undefined,
  fields: SupplierFields,
  signal: AbortSignal,
) {
  const { data } =
    id === undefined
      ? await apiClient.post<ApiResponse<SupplierRow>>(endpoints.suppliers.create, fields, {
          signal,
        })
      : await apiClient.patch<ApiResponse<SupplierRow>>(endpoints.suppliers.detail(id), fields, {
          signal,
        });
  assertSuccess(data);
  return data.message;
}

export async function changeSupplierStatus(id: number, isActive: boolean, signal: AbortSignal) {
  const { data } = await apiClient.patch<ApiResponse<SupplierRow>>(
    endpoints.suppliers.status(id),
    { isActive },
    { signal },
  );
  assertSuccess(data);
  return data.message;
}
