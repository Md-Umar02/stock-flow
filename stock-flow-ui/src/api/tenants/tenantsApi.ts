import { apiClient } from '../client';
import { endpoints } from '../endpoints';

export interface AssignedTenant {
  id: number;
  name: string;
  themeKey: string;
}

function isAssignedTenant(value: unknown): value is AssignedTenant {
  if (typeof value !== 'object' || value === null) return false;
  const { id, name, themeKey } = value as Partial<AssignedTenant>;
  return (
    typeof id === 'number' &&
    Number.isSafeInteger(id) &&
    id > 0 &&
    typeof name === 'string' &&
    name.trim().length > 0 &&
    typeof themeKey === 'string'
  );
}

export async function fetchAssignedTenants(signal: AbortSignal): Promise<AssignedTenant[]> {
  const { data: response } = await apiClient.get<{
    status?: boolean;
    message?: string;
    data?: unknown;
  }>(endpoints.tenants.mine, { signal });

  if (response?.status === false && typeof response.message === 'string') {
    throw new Error(response.message);
  }
  if (
    response?.status !== true ||
    !Array.isArray(response.data) ||
    !response.data.every(isAssignedTenant) ||
    new Set(response.data.map(({ id }) => id)).size !== response.data.length
  ) {
    throw new Error('StockFlow returned an invalid company list.');
  }

  return response.data;
}
