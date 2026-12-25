import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { fetchUsers } from '../../../api/users/usersApi';
import type { UserRow } from '../../../api/users/usersApi';
import { sessionEnded, sessionStarted } from '../auth/authSlice';

interface UsersState {
  rows: UserRow[];
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
  error: string | null;
  requestId: string | null;
}

const initialState: UsersState = { rows: [], status: 'idle', error: null, requestId: null };

export const loadUsers = createAsyncThunk('users/load', (_, { signal }) => fetchUsers(signal));

const usersSlice = createSlice({
  name: 'users',
  initialState,
  reducers: {},
  extraReducers(builder) {
    builder
      .addCase(loadUsers.pending, (state, action) => {
        state.rows = [];
        state.status = 'loading';
        state.error = null;
        state.requestId = action.meta.requestId;
      })
      .addCase(loadUsers.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.rows = action.payload;
        state.status = 'succeeded';
        state.requestId = null;
      })
      .addCase(loadUsers.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.status = action.meta.aborted ? 'idle' : 'failed';
        state.error = action.meta.aborted
          ? null
          : (action.error.message ?? 'Unable to load users.');
        state.requestId = null;
      })
      .addCase(sessionStarted, () => initialState)
      .addCase(sessionEnded, () => initialState);
  },
});

export const usersReducer = usersSlice.reducer;
