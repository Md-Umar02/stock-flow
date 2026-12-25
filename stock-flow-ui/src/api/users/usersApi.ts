import { apiClient } from '../client';
import { endpoints } from '../endpoints';

export interface UserRole {
  id: number;
  titleKey: string;
  displayName: string;
}

export interface Company {
  id: number;
  name: string;
}

export interface UserRow {
  id: number;
  employeeId: string;
  name: string;
  email: string;
  phoneNumber: string | null;
  roles: UserRole[];
  tenants: Company[];
  isActive: boolean;
  createdAt: string;
}

export interface CreateUserRequest {
  employeeId: string;
  name: string;
  email: string;
  phoneNumber?: string;
  roleId: number;
  isActive: boolean;
}

interface ApiResponse<T> {
  status: boolean;
  message: string;
  data?: T;
}

function assertSuccess(response: ApiResponse<unknown>) {
  if (typeof response?.status !== 'boolean' || typeof response.message !== 'string') {
    throw new Error('StockFlow returned an invalid user management response.');
  }
  if (!response.status) throw new Error(response.message);
}

async function fetchList<T>(endpoint: string, signal: AbortSignal): Promise<T[]> {
  const { data: response } = await apiClient.get<ApiResponse<T[]>>(endpoint, { signal });
  assertSuccess(response);
  if (!Array.isArray(response.data)) throw new Error('StockFlow returned an invalid list.');
  return response.data;
}

export const fetchUsers = (signal: AbortSignal) => fetchList<UserRow>(endpoints.users.list, signal);
export const fetchRoles = (signal: AbortSignal) =>
  fetchList<UserRole>(endpoints.users.roles, signal);
export const fetchCompanies = (signal: AbortSignal) =>
  fetchList<Company>(endpoints.users.companies, signal);

type EmailDeliveryStatus = 'ACCEPTED' | 'FAILED' | 'SKIPPED';

export async function createUser(request: CreateUserRequest, signal: AbortSignal) {
  const { data: response } = await apiClient.post<
    ApiResponse<{ emailDeliveryStatus: EmailDeliveryStatus }>
  >(endpoints.users.create, request, { signal });
  assertSuccess(response);
  return { message: response.message, emailDeliveryStatus: response.data?.emailDeliveryStatus };
}
