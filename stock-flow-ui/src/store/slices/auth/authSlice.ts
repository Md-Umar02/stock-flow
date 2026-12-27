import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

import type { RoleKey } from '../../../types/roles';

export type SessionStatus = 'anonymous' | 'restricted' | 'authenticated';
export type SessionNotice = 'passwordChanged' | 'reauthenticate';

interface AuthState {
  status: SessionStatus;
  notice: SessionNotice | null;
  email: string | null;
  roleKeys: readonly RoleKey[];
  themeKey: string | null;
  tenantId: number | null;
}

const initialState: AuthState = {
  status: 'anonymous',
  notice: null,
  email: null,
  roleKeys: [],
  themeKey: null,
  tenantId: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    sessionStarted(
      state,
      action: PayloadAction<{
        mustChangePassword: boolean;
        email: string;
        roleKeys: readonly RoleKey[];
        themeKey: string | null;
        tenantId: number | null;
      }>,
    ) {
      state.status = action.payload.mustChangePassword ? 'restricted' : 'authenticated';
      state.notice = null;
      state.email = action.payload.email;
      state.roleKeys = action.payload.mustChangePassword ? [] : [...action.payload.roleKeys];
      state.themeKey = action.payload.mustChangePassword ? null : action.payload.themeKey;
      state.tenantId = action.payload.mustChangePassword ? null : action.payload.tenantId;
    },
    sessionEnded(_state, action: PayloadAction<SessionNotice | null>) {
      return { ...initialState, notice: action.payload };
    },
  },
});

export const { sessionStarted, sessionEnded } = authSlice.actions;
export const authReducer = authSlice.reducer;
