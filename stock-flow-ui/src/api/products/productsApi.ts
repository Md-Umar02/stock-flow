import { apiClient } from '../client';
import { endpoints } from '../endpoints';
import { tenantRequest } from '../tenants/tenantRequest';

export type ProductReturnability = 'RETURNABLE' | 'NON_RETURNABLE';

export interface ProductSupplierInput {
  supplierId: number;
  purchasePrice: number;
  supplierSku?: string;
  leadTimeDays?: number;
  isPreferred: boolean;
}

export interface CreateProductFields {
  productName: string;
  description?: string;
  categoryId: number;
  costPrice: number;
  sellingPrice: number;
  returnability: ProductReturnability;
  hubLocationId: number;
  openingStock: number;
  reorderLevel: number;
  suppliers: ProductSupplierInput[];
  image?: File;
}

export interface ProductListItem {
  id: number;
  sku: string;
  productName: string;
  description: string | null;
  categoryId: number;
  category: { id: number; name: string };
  costPrice: string;
  sellingPrice: string;
  returnability: ProductReturnability;
  statusId: number;
  statusTitleKey: string;
  approvalStatus: string;
  isActive: boolean;
  createdById: number;
  createdBy: { id: number; name: string };
  createdAt: string;
  updatedAt: string;
  requestedHubLocationId: number;
  requestedHubLocation: { id: number; name: string };
  requestedOpeningStock: number;
  requestedReorderLevel: number;
  currentStock: number;
  hasLowStock: boolean;
  inventory: Array<{
    hubLocationId: number;
    hubLocation: { id: number; name: string };
    quantity: number;
    reorderLevel: number;
    isLowStock: boolean;
  }>;
  suppliers: Array<{
    supplierId: number;
    supplierCode: string;
    supplierName: string;
    purchasePrice: string;
    supplierSku: string | null;
    leadTimeDays: number | null;
    isPreferred: boolean;
    isActive: boolean;
    supplierIsActive: boolean;
  }>;
  imageId: number | null;
  imageUrl: string | null;
}

export interface ProductApprovalHistoryItem {
  id: number;
  productId: number;
  previousStatus: { id: number; titleKey: string; displayName: string } | null;
  newStatus: { id: number; titleKey: string; displayName: string };
  actionType: string;
  remarks: string | null;
  actorId: number;
  actorName: string;
  createdAt: string;
}

export interface ProductApprovalHistory {
  productId: number;
  history: ProductApprovalHistoryItem[];
}

interface ApiResponse<T = unknown> {
  status: boolean;
  message: string;
  data?: T;
}

interface ProductListResponse {
  status: boolean;
  message: string;
  data?: ProductListItem[];
}

export async function fetchProducts(signal: AbortSignal): Promise<ProductListItem[]> {
  const data = await tenantRequest<ProductListResponse>({
    method: 'GET',
    url: endpoints.products.list,
    signal,
  });
  if (typeof data?.status !== 'boolean' || typeof data.message !== 'string') {
    throw new Error('StockFlow returned an invalid product list response.');
  }
  if (!data.status) throw new Error(data.message);
  if (!Array.isArray(data.data)) throw new Error('StockFlow returned an invalid product list.');
  return data.data;
}

export async function createProduct(fields: CreateProductFields, signal: AbortSignal) {
  const body = new FormData();
  body.append('productName', fields.productName);
  if (fields.description) body.append('description', fields.description);
  body.append('categoryId', String(fields.categoryId));
  body.append('costPrice', fields.costPrice.toFixed(2));
  body.append('sellingPrice', fields.sellingPrice.toFixed(2));
  body.append('returnability', fields.returnability);
  body.append('hubLocationId', String(fields.hubLocationId));
  body.append('openingStock', String(fields.openingStock));
  body.append('reorderLevel', String(fields.reorderLevel));
  body.append('suppliers', JSON.stringify(fields.suppliers));
  if (fields.image) body.append('image', fields.image);

  const { data } = await apiClient.post<ApiResponse>(endpoints.products.create, body, { signal });
  if (typeof data?.status !== 'boolean' || typeof data.message !== 'string') {
    throw new Error('StockFlow returned an invalid product response.');
  }
  if (!data.status) throw new Error(data.message);
  return data.message;
}

function readResponse<T>(data: ApiResponse<T>): T | undefined {
  if (typeof data?.status !== 'boolean' || typeof data.message !== 'string') {
    throw new Error('StockFlow returned an invalid product response.');
  }
  if (!data.status) throw new Error(data.message);
  return data.data;
}

export async function fetchProductApprovalHistory(
  productId: number,
  signal: AbortSignal,
): Promise<ProductApprovalHistory> {
  const response = await tenantRequest<ApiResponse<ProductApprovalHistory>>({
    method: 'GET',
    url: endpoints.products.approvalHistory(productId),
    signal,
  });
  const result = readResponse(response);
  if (!result || !Array.isArray(result.history) || result.productId !== productId) {
    throw new Error('StockFlow returned an invalid approval history.');
  }
  return result;
}

export async function approveProduct(productId: number, remarks: string, signal: AbortSignal) {
  const response = await tenantRequest<ApiResponse>({
    method: 'PATCH',
    url: endpoints.products.approve(productId),
    data: remarks.trim() ? { remarks: remarks.trim() } : {},
    signal,
  });
  if (typeof response.status !== 'boolean' || typeof response.message !== 'string') {
    throw new Error('StockFlow returned an invalid product response.');
  }
  if (!response.status) throw new Error(response.message);
  return response.message;
}

export async function rejectProduct(productId: number, remarks: string, signal: AbortSignal) {
  const response = await tenantRequest<ApiResponse>({
    method: 'PATCH',
    url: endpoints.products.reject(productId),
    data: { remarks: remarks.trim() },
    signal,
  });
  if (typeof response.status !== 'boolean' || typeof response.message !== 'string') {
    throw new Error('StockFlow returned an invalid product response.');
  }
  if (!response.status) throw new Error(response.message);
  return response.message;
}
