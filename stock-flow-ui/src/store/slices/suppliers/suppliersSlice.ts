import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { fetchSuppliers } from '../../../api/suppliers/suppliersApi';
import type { SupplierRow, SupplierSummary } from '../../../api/suppliers/suppliersApi';
import { sessionEnded, sessionStarted } from '../auth/authSlice';

interface SuppliersState {
  rows: SupplierRow[];
  summary: SupplierSummary | null;
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
  error: string | null;
  requestId: string | null;
}

const initialState: SuppliersState = {
  rows: [],
  summary: null,
  status: 'idle',
  error: null,
  requestId: null,
};

export const loadSuppliers = createAsyncThunk('suppliers/load', (_, { signal }) =>
  fetchSuppliers(signal),
);

const suppliersSlice = createSlice({
  name: 'suppliers',
  initialState,
  reducers: {},
  extraReducers(builder) {
    builder
      .addCase(loadSuppliers.pending, (state, action) => {
        state.rows = [];
        state.summary = null;
        state.status = 'loading';
        state.error = null;
        state.requestId = action.meta.requestId;
      })
      .addCase(loadSuppliers.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.rows = action.payload.rows;
        state.summary = action.payload.summary;
        state.status = 'succeeded';
        state.requestId = null;
      })
      .addCase(loadSuppliers.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.status = action.meta.aborted ? 'idle' : 'failed';
        state.error = action.meta.aborted
          ? null
          : (action.error.message ?? 'Unable to load suppliers.');
        state.requestId = null;
      })
      .addCase(sessionStarted, () => initialState)
      .addCase(sessionEnded, () => initialState);
  },
});

export const suppliersReducer = suppliersSlice.reducer;
