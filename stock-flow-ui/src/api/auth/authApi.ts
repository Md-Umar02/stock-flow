import { apiClient } from '../client';
import { endpoints } from '../endpoints';
import { roles } from '../../types/roles';
import type { RoleKey } from '../../types/roles';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResult {
  accessToken: string;
  email: string;
  roleKeys: RoleKey[];
  mustChangePassword: boolean;
  tenantId: number | null;
  themeKey: string | null;
}

type LoginResponse = Omit<LoginResult, 'roleKeys' | 'themeKey' | 'tenantId'> & {
  roleKeys: unknown;
  tenantId?: unknown;
  themeKey?: unknown;
};

export interface ChangeTemporaryPasswordRequest {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

interface AuthResponse<T = never> {
  status: boolean;
  message: string;
  data?: T;
}

function assertSuccess(response: AuthResponse<unknown>) {
  if (typeof response?.status !== 'boolean' || typeof response.message !== 'string') {
    throw new Error('StockFlow returned an invalid authentication response.');
  }
  if (!response.status) {
    throw new Error(response.message);
  }
}

function readSession(response: AuthResponse<LoginResponse>): LoginResult {
  assertSuccess(response);

  const session = response.data;
  if (
    typeof session?.accessToken !== 'string' ||
    !session.accessToken ||
    typeof session.email !== 'string' ||
    !session.email ||
    !Array.isArray(session.roleKeys) ||
    !session.roleKeys.every((role: unknown) => typeof role === 'string') ||
    typeof session.mustChangePassword !== 'boolean' ||
    (session.tenantId !== undefined &&
      session.tenantId !== null &&
      typeof session.tenantId !== 'number')
  ) {
    throw new Error('StockFlow returned an invalid session.');
  }
  const roleKeys: readonly string[] = session.roleKeys;
  return {
    ...session,
    roleKeys: Object.values(roles).filter((role) => roleKeys.includes(role)),
    tenantId: typeof session.tenantId === 'number' ? session.tenantId : null,
    themeKey: typeof session.themeKey === 'string' ? session.themeKey : null,
  };
}

export async function login(request: LoginRequest, signal?: AbortSignal): Promise<LoginResult> {
  const { data } = await apiClient.post<AuthResponse<LoginResponse>>(
    endpoints.auth.login,
    request,
    { headers: { Authorization: false }, signal },
  );
  return readSession(data);
}

export async function fetchSession(signal: AbortSignal): Promise<LoginResult> {
  const { data } = await apiClient.get<AuthResponse<LoginResponse>>(endpoints.auth.session, {
    headers: { Authorization: false },
    signal,
  });
  return readSession(data);
}

export async function deleteSession() {
  await apiClient.delete(endpoints.auth.session, { headers: { Authorization: false } });
}

export async function changeTemporaryPassword(
  request: ChangeTemporaryPasswordRequest,
  signal?: AbortSignal,
) {
  const { data: response } = await apiClient.post<AuthResponse>(
    endpoints.auth.changeTemporaryPassword,
    request,
    { signal },
  );
  assertSuccess(response);
  return response.message;
}
