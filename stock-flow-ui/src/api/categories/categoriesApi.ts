import { apiClient } from '../client';
import { endpoints } from '../endpoints';

export interface CategoryFields { name: string; description?: string; isActive: boolean; }
export interface CategoryRow extends CategoryFields { id: number; createdAt: string; updatedAt: string; }
export interface CategorySummary { total: number; active: number; inactive: number; }
interface CategoryPage { rows: CategoryRow[]; total: number; pageSize: number; summary: CategorySummary; }
interface ApiResponse<T> { status: boolean; message: string; data?: T; }
export interface CategoryOption { id: number; name: string; }
export async function fetchCategoryOptions(signal: AbortSignal): Promise<CategoryOption[]> {
  const { data } = await apiClient.get<ApiResponse<CategoryOption[]>>(endpoints.categories.dropdown, { signal });
  assertSuccess(data);
  if (!Array.isArray(data.data)) throw new Error('StockFlow returned invalid category options.');
  return data.data;
}
function assertSuccess(response: ApiResponse<unknown>) { if (typeof response?.status !== 'boolean' || typeof response.message !== 'string') throw new Error('StockFlow returned an invalid category response.'); if (!response.status) throw new Error(response.message); }
async function fetchPage(page: number, signal: AbortSignal) {
  const { data } = await apiClient.get<ApiResponse<CategoryPage>>(endpoints.categories.list, { signal, params: { page, pageSize: 100, sortBy: 'createdAt', sortDirection: 'desc' } });
  assertSuccess(data); const result = data.data;
  if (!result || !Array.isArray(result.rows) || !Number.isInteger(result.total) || !result.summary) throw new Error('StockFlow returned an invalid category list.');
  return result;
}
export async function fetchCategories(signal: AbortSignal) { const first = await fetchPage(1, signal); const rows = [...first.rows]; for (let page = 2; page <= Math.ceil(first.total / first.pageSize); page += 1) rows.push(...(await fetchPage(page, signal)).rows); return { rows, summary: first.summary }; }
export async function saveCategory(id: number | undefined, fields: CategoryFields, signal: AbortSignal) { const { data } = id === undefined ? await apiClient.post<ApiResponse<CategoryRow>>(endpoints.categories.create, fields, { signal }) : await apiClient.patch<ApiResponse<CategoryRow>>(endpoints.categories.detail(id), fields, { signal }); assertSuccess(data); return data.message; }
export async function changeCategoryStatus(id: number, isActive: boolean, signal: AbortSignal) { const { data } = await apiClient.patch<ApiResponse<CategoryRow>>(endpoints.categories.status(id), { isActive }, { signal }); assertSuccess(data); return data.message; }
