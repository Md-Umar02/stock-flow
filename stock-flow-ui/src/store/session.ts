import type { RoleKey } from '../types/roles';
import { store } from './index';
import { sessionEnded, sessionStarted } from './slices/auth/authSlice';
import type { SessionNotice } from './slices/auth/authSlice';

let accessToken: string | undefined;
let expiryTimer: ReturnType<typeof setTimeout> | undefined;

function getTokenExpiry(token: string): number | undefined {
  const payload = token.split('.')[1];
  if (!payload) return;

  // The expiry claim schedules local sign-out. The API validates the token.
  try {
    const claims: { exp?: unknown } | null = JSON.parse(
      atob(payload.replace(/-/g, '+').replace(/_/g, '/')),
    );
    const expiry = claims?.exp;
    if (typeof expiry === 'number' && Number.isSafeInteger(expiry * 1000)) {
      return expiry * 1000;
    }
  } catch {
    return;
  }
}

export function getAccessToken() {
  return accessToken;
}

export function startSession(
  token: string,
  mustChangePassword: boolean,
  email: string,
  verifiedRoleKeys: readonly RoleKey[],
) {
  clearTimeout(expiryTimer);
  const expiry = getTokenExpiry(token);
  if (expiry !== undefined) {
    const remaining = expiry - Date.now();
    if (remaining <= 0) {
      endSession('reauthenticate');
      return;
    }
    expiryTimer = setTimeout(() => endSession('reauthenticate'), remaining);
  }
  accessToken = token;
  store.dispatch(sessionStarted({ mustChangePassword, email, roleKeys: verifiedRoleKeys }));
}

export function endSession(notice: SessionNotice | null = null) {
  clearTimeout(expiryTimer);
  expiryTimer = undefined;
  accessToken = undefined;
  store.dispatch(sessionEnded(notice));
}
