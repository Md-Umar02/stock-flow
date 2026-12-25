import type { CookieOptions, Request } from 'express';

export const SESSION_COOKIE = 'stockflow_session';

export function sessionCookieOptions(request: Request): CookieOptions {
  return {
    httpOnly: true,
    secure: request.secure || process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/auth/session',
  };
}

export function readSessionCookie(request: Request): string | undefined {
  const prefix = SESSION_COOKIE + '=';
  const match = request.headers.cookie
    ?.split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(prefix));
  const token = match?.slice(prefix.length);
  return token && /^[A-Za-z0-9_.-]+$/.test(token) ? token : undefined;
}
