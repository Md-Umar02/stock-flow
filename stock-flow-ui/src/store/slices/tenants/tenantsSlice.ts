import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { fetchAssignedTenants } from '../../../api/tenants/tenantsApi';
import type { AssignedTenant } from '../../../api/tenants/tenantsApi';
import { canSwitchCompanies } from '../../../types/roles';
import type { RootState } from '../../index';
import { getTenantPreference } from '../../tenantPreference';
import { sessionEnded, sessionStarted } from '../auth/authSlice';

interface TenantsState {
  assignedTenants: AssignedTenant[];
  activeTenantId: number | null;
  status: 'idle' | 'loading' | 'ready' | 'failed';
  error: string | null;
  requestId: string | null;
  scopeVersion: number;
}

const initialState: TenantsState = {
  assignedTenants: [],
  activeTenantId: null,
  status: 'idle',
  error: null,
  requestId: null,
  scopeVersion: 0,
};

export const loadAssignedTenants = createAsyncThunk(
  'tenants/loadAssigned',
  async (_, { signal, getState }) => {
    const preferredTenantId = getTenantPreference((getState() as RootState).auth.email);
    return { assignedTenants: await fetchAssignedTenants(signal), preferredTenantId };
  },
  {
    condition: (_, { getState }) => {
      const { auth } = getState() as RootState;
      return auth.status === 'authenticated' && canSwitchCompanies(auth.roleKeys);
    },
  },
);

function resetTenants(state: TenantsState): TenantsState {
  return { ...initialState, scopeVersion: state.scopeVersion + 1 };
}

const tenantsSlice = createSlice({
  name: 'tenants',
  initialState,
  reducers: {
    selectTenant(state, action: PayloadAction<number>) {
      if (
        state.status !== 'ready' ||
        state.activeTenantId === action.payload ||
        !state.assignedTenants.some(({ id }) => id === action.payload)
      ) {
        return;
      }
      state.activeTenantId = action.payload;
      state.scopeVersion++;
    },
  },
  extraReducers: (builder) =>
    builder
      .addCase(loadAssignedTenants.pending, (state, action) => {
        return { ...resetTenants(state), status: 'loading', requestId: action.meta.requestId };
      })
      .addCase(loadAssignedTenants.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        const { assignedTenants, preferredTenantId } = action.payload;
        const preferredTenant = assignedTenants.find(({ id }) => id === preferredTenantId);
        const defaultTenant = assignedTenants.find(({ themeKey }) => themeKey === 'company-a');
        state.assignedTenants = assignedTenants;
        state.activeTenantId = (preferredTenant ?? defaultTenant ?? assignedTenants[0])?.id ?? null;
        state.status = 'ready';
        state.requestId = null;
      })
      .addCase(loadAssignedTenants.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.requestId = null;
        state.status = action.meta.aborted ? 'idle' : 'failed';
        state.error = action.meta.aborted
          ? null
          : (action.error.message ?? 'Unable to load your companies.');
      })
      .addCase(sessionStarted, (state, action) => ({
        ...resetTenants(state),
        activeTenantId: action.payload.tenantId,
      }))
      .addCase(sessionEnded, resetTenants),
});

export const { selectTenant } = tenantsSlice.actions;
export const tenantsReducer = tenantsSlice.reducer;

export const selectActiveTenant = ({ tenants }: RootState) =>
  tenants.assignedTenants.find(({ id }) => id === tenants.activeTenantId);
