/**
 * Thin client for the Managed Better Auth endpoints exposed at /api/auth.
 *
 * Express proxies these routes to Neon Auth so the session cookie stays
 * first-party. The API itself expects an EdDSA bearer JWT, which is minted by
 * GET /api/auth/token from the cookie session.
 */

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  image: string | null;
}

export interface AuthSession {
  user: AuthUser;
  session: {
    expiresAt: string;
    [key: string]: unknown;
  };
}

interface AuthErrorBody {
  message?: string;
  code?: string;
  error?: string;
}

export class AuthError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'AuthError';
    this.status = status;
    this.code = code;
  }
}

const AUTH_BASE = '/api/auth';

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${AUTH_BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      accept: 'application/json',
      ...(init.body ? { 'content-type': 'application/json' } : {}),
      ...init.headers,
    },
  });

  const text = await response.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }

  if (!response.ok) {
    const errorBody = (body ?? {}) as AuthErrorBody;
    throw new AuthError(
      response.status,
      errorBody.code ?? errorBody.error ?? 'AUTH_ERROR',
      errorBody.message ?? 'Authentication request failed.',
    );
  }

  return body as T;
}

export function signIn(email: string, password: string): Promise<unknown> {
  return request('/sign-in/email', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim(), password }),
  });
}

export function signUp(name: string, email: string, password: string): Promise<unknown> {
  return request('/sign-up/email', {
    method: 'POST',
    body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
  });
}

export function signOut(): Promise<unknown> {
  return request('/sign-out', { method: 'POST' });
}

export function getSession(): Promise<AuthSession | null> {
  return request<AuthSession | null>('/get-session');
}

export function sendVerificationOtp(email: string): Promise<unknown> {
  return request('/email-otp/send-verification-otp', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim(), type: 'email-verification' }),
  });
}

export function verifyEmailOtp(email: string, otp: string): Promise<unknown> {
  return request('/email-otp/verify-email', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim(), otp: otp.trim() }),
  });
}

export function requestPasswordReset(email: string, redirectTo: string): Promise<unknown> {
  return request('/request-password-reset', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim(), redirectTo }),
  });
}

export function resetPassword(token: string, newPassword: string): Promise<unknown> {
  return request('/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, newPassword }),
  });
}

interface CachedJwt {
  token: string;
  expiresAt: number;
}

let cachedJwt: CachedJwt | null = null;
let inFlightJwt: Promise<string> | null = null;

function expiryFromJwt(token: string): number {
  try {
    const payload = token.split('.')[1];
    if (!payload) return Date.now() + 60_000;
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const claims = JSON.parse(json) as { exp?: number };
    return typeof claims.exp === 'number' ? claims.exp * 1000 : Date.now() + 60_000;
  } catch {
    return Date.now() + 60_000;
  }
}

export function clearJwtCache(): void {
  cachedJwt = null;
  inFlightJwt = null;
}

/**
 * Returns a bearer JWT for the current cookie session.
 * The token is cached until shortly before it expires so a page that makes six
 * API calls only asks the auth service for one token.
 */
export async function getJwt(force = false): Promise<string> {
  if (!force && cachedJwt && cachedJwt.expiresAt - 30_000 > Date.now()) {
    return cachedJwt.token;
  }

  if (!force && inFlightJwt) return inFlightJwt;

  const pending = (async () => {
    const response = await fetch(`${AUTH_BASE}/token`, {
      credentials: 'include',
      headers: { accept: 'application/json' },
    });

    if (!response.ok) {
      clearJwtCache();
      throw new AuthError(response.status, 'NO_SESSION', 'Sign in to continue.');
    }

    const body = (await response.json()) as { token?: string };
    if (!body.token) {
      clearJwtCache();
      throw new AuthError(401, 'NO_SESSION', 'Sign in to continue.');
    }

    cachedJwt = { token: body.token, expiresAt: expiryFromJwt(body.token) };
    return body.token;
  })();

  inFlightJwt = pending;
  try {
    return await pending;
  } finally {
    if (inFlightJwt === pending) inFlightJwt = null;
  }
}
