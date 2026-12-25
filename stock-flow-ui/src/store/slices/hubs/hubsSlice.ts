import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { fetchHubs } from '../../../api/hub-locations/hubLocationsApi';
import type { HubRow, HubSummary } from '../../../api/hub-locations/hubLocationsApi';
import { sessionEnded, sessionStarted } from '../auth/authSlice';

interface HubsState {
  rows: HubRow[];
  summary: HubSummary | null;
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
  error: string | null;
  requestId: string | null;
}

const initialState: HubsState = {
  rows: [],
  summary: null,
  status: 'idle',
  error: null,
  requestId: null,
};

export const loadHubs = createAsyncThunk('hubs/load', (_, { signal }) => fetchHubs(signal));

const hubsSlice = createSlice({
  name: 'hubs',
  initialState,
  reducers: {},
  extraReducers(builder) {
    builder
      .addCase(loadHubs.pending, (state, action) => {
        state.rows = [];
        state.summary = null;
        state.status = 'loading';
        state.error = null;
        state.requestId = action.meta.requestId;
      })
      .addCase(loadHubs.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.rows = action.payload.rows;
        state.summary = action.payload.summary;
        state.status = 'succeeded';
        state.requestId = null;
      })
      .addCase(loadHubs.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.status = action.meta.aborted ? 'idle' : 'failed';
        state.error = action.meta.aborted ? null : (action.error.message ?? 'Unable to load hubs.');
        state.requestId = null;
      })
      .addCase(sessionStarted, () => initialState)
      .addCase(sessionEnded, () => initialState);
  },
});

export const hubsReducer = hubsSlice.reducer;
