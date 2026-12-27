import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  approveProduct,
  fetchProductApprovalHistory,
  fetchProducts,
  rejectProduct,
} from '../../../api/products/productsApi';
import type { ProductApprovalHistory, ProductListItem } from '../../../api/products/productsApi';
import { sessionEnded, sessionStarted } from '../auth/authSlice';
import { selectTenant } from '../tenants/tenantsSlice';

interface ProductsState {
  rows: ProductListItem[];
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
  error: string | null;
  requestId: string | null;
  approvalHistory: ProductApprovalHistory | null;
  approvalHistoryProductId: number | null;
  approvalHistoryStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
  approvalHistoryError: string | null;
  approvalHistoryRequestId: string | null;
  mutationStatus: 'idle' | 'loading';
  mutationError: string | null;
  mutationRequestId: string | null;
  mutationTenantId: number | null;
  mutationScopeVersion: number | null;
}

const initialState: ProductsState = {
  rows: [],
  status: 'idle',
  error: null,
  requestId: null,
  approvalHistory: null,
  approvalHistoryProductId: null,
  approvalHistoryStatus: 'idle',
  approvalHistoryError: null,
  approvalHistoryRequestId: null,
  mutationStatus: 'idle',
  mutationError: null,
  mutationRequestId: null,
  mutationTenantId: null,
  mutationScopeVersion: null,
};

export const loadProducts = createAsyncThunk('products/load', (_, { signal }) =>
  fetchProducts(signal),
);

interface ScopedProductRequest {
  productId: number;
  tenantId: number;
  scopeVersion: number;
}

export const loadProductApprovalHistory = createAsyncThunk(
  'products/approvalHistory',
  ({ productId }: ScopedProductRequest, { signal }) =>
    fetchProductApprovalHistory(productId, signal),
);

interface ProductMutationRequest extends ScopedProductRequest {
  remarks: string;
}

export const approvePendingProduct = createAsyncThunk(
  'products/approve',
  ({ productId, remarks }: ProductMutationRequest, { signal }) =>
    approveProduct(productId, remarks, signal),
);

export const rejectPendingProduct = createAsyncThunk(
  'products/reject',
  ({ productId, remarks }: ProductMutationRequest, { signal }) =>
    rejectProduct(productId, remarks, signal),
);

const productsSlice = createSlice({
  name: 'products',
  initialState,
  extraReducers(builder) {
    builder
      .addCase(loadProducts.pending, (state, action) => {
        state.rows = [];
        state.status = 'loading';
        state.error = null;
        state.requestId = action.meta.requestId;
      })
      .addCase(loadProducts.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.rows = action.payload;
        state.status = 'succeeded';
        state.requestId = null;
      })
      .addCase(loadProducts.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.status = action.meta.aborted ? 'idle' : 'failed';
        state.error = action.meta.aborted
          ? null
          : (action.error.message ?? 'Unable to load products.');
        state.requestId = null;
      })
      .addCase(loadProductApprovalHistory.pending, (state, action) => {
        state.approvalHistory = null;
        state.approvalHistoryProductId = action.meta.arg.productId;
        state.approvalHistoryStatus = 'loading';
        state.approvalHistoryError = null;
        state.approvalHistoryRequestId = action.meta.requestId;
      })
      .addCase(loadProductApprovalHistory.fulfilled, (state, action) => {
        if (
          state.approvalHistoryRequestId !== action.meta.requestId ||
          action.payload.productId !== action.meta.arg.productId
        )
          return;
        state.approvalHistory = action.payload;
        state.approvalHistoryStatus = 'succeeded';
        state.approvalHistoryRequestId = null;
      })
      .addCase(loadProductApprovalHistory.rejected, (state, action) => {
        if (state.approvalHistoryRequestId !== action.meta.requestId) return;
        state.approvalHistoryStatus = action.meta.aborted ? 'idle' : 'failed';
        state.approvalHistoryError = action.meta.aborted
          ? null
          : (action.error.message ?? 'Unable to load approval history.');
        state.approvalHistoryRequestId = null;
      })
      .addCase(sessionStarted, () => initialState)
      .addCase(selectTenant, () => initialState)
      .addCase(sessionEnded, () => initialState)
      .addMatcher(
        (action) =>
          approvePendingProduct.pending.match(action) || rejectPendingProduct.pending.match(action),
        (state, action) => {
          state.mutationStatus = 'loading';
          state.mutationError = null;
          state.mutationRequestId = action.meta.requestId;
          state.mutationTenantId = action.meta.arg.tenantId;
          state.mutationScopeVersion = action.meta.arg.scopeVersion;
        },
      )
      .addMatcher(
        (action) =>
          approvePendingProduct.fulfilled.match(action) ||
          rejectPendingProduct.fulfilled.match(action),
        (state, action) => {
          if (
            state.mutationRequestId !== action.meta.requestId ||
            state.mutationTenantId !== action.meta.arg.tenantId ||
            state.mutationScopeVersion !== action.meta.arg.scopeVersion
          )
            return;
          state.mutationStatus = 'idle';
          state.mutationError = null;
          state.mutationRequestId = null;
        },
      )
      .addMatcher(
        (action) =>
          approvePendingProduct.rejected.match(action) ||
          rejectPendingProduct.rejected.match(action),
        (state, action) => {
          if (
            state.mutationRequestId !== action.meta.requestId ||
            state.mutationTenantId !== action.meta.arg.tenantId ||
            state.mutationScopeVersion !== action.meta.arg.scopeVersion
          )
            return;
          state.mutationStatus = 'idle';
          state.mutationError = action.meta.aborted
            ? null
            : (action.error.message ?? 'Unable to update product approval.');
          state.mutationRequestId = null;
        },
      );
  },
  reducers: {
    clearProductMutationError(state) {
      state.mutationError = null;
    },
  },
});

export const { clearProductMutationError } = productsSlice.actions;
export const productsReducer = productsSlice.reducer;
