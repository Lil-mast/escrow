import type { RequestHandler } from 'express';
import { config } from '../config.js';
import { ApiError } from '../lib/http.js';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const trustedOrigin: RequestHandler = (req, _res, next) => {
  if (!UNSAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  const origin = req.header('origin');
  if (!origin) {
    // Non-browser clients do not send Origin. They must not rely on cookie auth
    // from a cross-site context, which SameSite=Lax already blocks.
    next();
    return;
  }

  if (config.corsOrigins.includes(origin)) {
    next();
    return;
  }

  next(new ApiError(403, 'FORBIDDEN', 'Request origin is not allowed'));
};
