import { rateLimit } from 'express-rate-limit';
import type { RequestHandler } from 'express';
import { config } from '../config.js';
import { ApiError } from '../lib/http.js';

function limiter(max: number): RequestHandler {
  return rateLimit({
    windowMs: config.rateLimit.windowMs,
    limit: max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => config.isTest,
    handler: (_req, _res, next) => {
      next(
        new ApiError(
          429,
          'RATE_LIMITED',
          'Too many requests. Try again later.',
          { retryAfterMs: config.rateLimit.windowMs },
        ),
      );
    },
  }) as unknown as RequestHandler;
}

export const generalLimiter = limiter(config.rateLimit.max);
export const authLimiter = limiter(config.rateLimit.authMax);
