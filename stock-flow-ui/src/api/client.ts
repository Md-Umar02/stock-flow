import axios from 'axios';
import { endSession, getAccessToken } from '../store/session';

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

export const apiClient = axios.create({
  baseURL: '/api',
  allowAbsoluteUrls: false,
  timeout: 15_000,
});

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token && !config.headers.has('Authorization')) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

apiClient.interceptors.response.use(undefined, (error: unknown) => {
  if (axios.isCancel(error)) {
    return Promise.reject(new ApiRequestError('The request was cancelled.'));
  }

  if (!axios.isAxiosError<{ message?: unknown }>(error)) {
    return Promise.reject(new ApiRequestError('The request could not be completed.'));
  }

  const status = error.response?.status;
  const token = getAccessToken();
  if (status === 401 && token && error.config?.headers.get('Authorization') === `Bearer ${token}`) {
    endSession('reauthenticate');
  }

  if (status && status >= 500) {
    return Promise.reject(
      new ApiRequestError(
        'The StockFlow API could not complete the request. Try again later.',
        status,
      ),
    );
  }

  const message = error.response?.data?.message;
  const details = Array.isArray(message)
    ? message.filter((item): item is string => typeof item === 'string').join(' ')
    : message;
  const fallback = status ? 'The request could not be completed.' : 'Unable to reach StockFlow.';

  return Promise.reject(
    new ApiRequestError(typeof details === 'string' && details ? details : fallback, status),
  );
});
