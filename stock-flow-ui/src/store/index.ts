import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import { authReducer } from './slices/auth/authSlice';
import { hubsReducer } from './slices/hubs/hubsSlice';
import { categoriesReducer } from './slices/categories/categoriesSlice';
import { suppliersReducer } from './slices/suppliers/suppliersSlice';
import { tenantsReducer } from './slices/tenants/tenantsSlice';
import { usersReducer } from './slices/users/usersSlice';
import { productsReducer } from './slices/products/productsSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    tenants: tenantsReducer,
    users: usersReducer,
    hubs: hubsReducer,
    categories: categoriesReducer,
    suppliers: suppliersReducer,
    products: productsReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
