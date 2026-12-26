import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { fetchCategories } from '../../../api/categories/categoriesApi';
import type { CategoryRow, CategorySummary } from '../../../api/categories/categoriesApi';
import { sessionEnded, sessionStarted } from '../auth/authSlice';
interface CategoriesState { rows: CategoryRow[]; summary: CategorySummary | null; status: 'idle' | 'loading' | 'succeeded' | 'failed'; error: string | null; requestId: string | null; }
const initialState: CategoriesState = { rows: [], summary: null, status: 'idle', error: null, requestId: null };
export const loadCategories = createAsyncThunk('categories/load', (_, { signal }) => fetchCategories(signal));
const categoriesSlice = createSlice({ name: 'categories', initialState, reducers: {}, extraReducers(builder) { builder.addCase(loadCategories.pending, (state, action) => { state.rows = []; state.summary = null; state.status = 'loading'; state.error = null; state.requestId = action.meta.requestId; }).addCase(loadCategories.fulfilled, (state, action) => { if (state.requestId !== action.meta.requestId) return; state.rows = action.payload.rows; state.summary = action.payload.summary; state.status = 'succeeded'; state.requestId = null; }).addCase(loadCategories.rejected, (state, action) => { if (state.requestId !== action.meta.requestId) return; state.status = action.meta.aborted ? 'idle' : 'failed'; state.error = action.meta.aborted ? null : (action.error.message ?? 'Unable to load categories.'); state.requestId = null; }).addCase(sessionStarted, () => initialState).addCase(sessionEnded, () => initialState); } });
export const categoriesReducer = categoriesSlice.reducer;
