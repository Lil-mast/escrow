import { Readable } from 'node:stream';
import type { RequestHandler } from 'express';
import { config } from '../config.js';
import { ApiError } from '../lib/http.js';
import { logger } from '../lib/logger.js';

const FORWARDED_REQUEST_HEADERS = [
  'accept',
  'accept-language',
  'content-type',
  'cookie',
  'origin',
  'referer',
  'user-agent',
] as const;

/**
 * Reverse proxies Neon Auth through the API origin.
 *
 * Proxying keeps the Better Auth session cookie first-party, which avoids
 * third-party cookie blocking in Safari and removes the need for cross-origin
 * credentials between the SPA, the API, and the auth service. The upstream
 * service still owns every credential, token, and session record.
 */
export const authProxy: RequestHandler = async (req, res, next) => {
  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = req.header(name);
    if (value) headers.set(name, value);
  }
  headers.set('x-forwarded-for', req.ip ?? '');
  headers.set('x-forwarded-proto', req.protocol);

  const hasBody = req.method !== 'GET' && req.method !== 'HEAD' && req.body !== undefined;
  const body = hasBody ? JSON.stringify(req.body ?? {}) : undefined;
  if (body) headers.set('content-type', 'application/json');

  let upstream: Response;
  try {
    upstream = await fetch(`${config.neonAuth.baseUrl}${req.url}`, {
      method: req.method,
      headers,
      body,
      redirect: 'manual',
      signal: AbortSignal.timeout(config.neonAuth.proxyTimeoutMs),
    });
  } catch (error) {
    logger.error({ err: error, path: req.url }, 'neon auth upstream request failed');
    next(
      new ApiError(
        502,
        'AUTH_UPSTREAM_ERROR',
        'The authentication service is temporarily unavailable.',
      ),
    );
    return;
  }

  res.status(upstream.status);

  const contentType = upstream.headers.get('content-type');
  if (contentType) res.setHeader('content-type', contentType);

  const cacheControl = upstream.headers.get('cache-control');
  if (cacheControl) res.setHeader('cache-control', cacheControl);

  const pragma = upstream.headers.get('pragma');
  if (pragma) res.setHeader('pragma', pragma);

  const jwt = upstream.headers.get('set-auth-jwt');
  if (jwt) res.setHeader('set-auth-jwt', jwt);

  const setCookies = upstream.headers.getSetCookie?.() ?? [];
  for (const cookie of setCookies) {
    res.append('set-cookie', cookie);
  }

  if (!upstream.body) {
    res.end();
    return;
  }

  Readable.fromWeb(upstream.body as import('node:stream/web').ReadableStream<Uint8Array>)
    .on('error', (error) => {
      logger.error({ err: error, path: req.url }, 'neon auth upstream stream failed');
      if (!res.headersSent) {
        next(new ApiError(502, 'AUTH_UPSTREAM_ERROR', 'Authentication response failed.'));
      } else {
        res.destroy(error);
      }
    })
    .pipe(res);
};
