import { AxiosHeaders, CanceledError } from 'axios';
import type { AxiosRequestConfig } from 'axios';
import { store } from '../../store';
import { getAccessToken } from '../../store/session';
import { apiClient, ApiRequestError } from '../client';

type TenantRequestConfig = Omit<AxiosRequestConfig, 'headers'> & {
  headers?: ConstructorParameters<typeof AxiosHeaders>[0];
};

/** Use for company-owned APIs. Assignment discovery and global APIs use apiClient directly. */
export async function tenantRequest<T>(config: TenantRequestConfig): Promise<T> {
  const { activeTenantId, scopeVersion } = store.getState().tenants;
  if (activeTenantId === null) throw new ApiRequestError('Select a company first.');
  const token = getAccessToken();
  if (!token) throw new ApiRequestError('Sign in to continue.', 401);

  const headers = new AxiosHeaders(config.headers);
  headers.set('Authorization', `Bearer ${token}`, true);
  headers.set('X-Tenant-Id', String(activeTenantId), true);
  const response = await apiClient.request<T>({ ...config, headers }).catch((error: unknown) => {
    if (store.getState().tenants.scopeVersion !== scopeVersion) throw new CanceledError();
    throw error;
  });
  if (store.getState().tenants.scopeVersion !== scopeVersion) throw new CanceledError();
  return response.data;
}
