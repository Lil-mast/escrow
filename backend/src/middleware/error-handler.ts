import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { config } from '../config.js';
import { ApiError } from '../lib/http.js';

interface PostgresError {
  code?: string;
  detail?: string;
  constraint?: string;
}

function isPostgresError(error: unknown): error is PostgresError {
  return typeof error === 'object' && error !== null && 'code' in error;
}

export const notFound: RequestHandler = (req, _res, next) => {
  next(new ApiError(404, 'NOT_FOUND', `Route ${req.method} ${req.path} not found`));
};

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Internal server error';
  let details: unknown = null;

  if (error instanceof ApiError) {
    status = error.status;
    code = error.code;
    message = error.message;
    details = error.details ?? null;
  } else if (error instanceof ZodError) {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Request validation failed';
    details = error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
  } else if (isPostgresError(error)) {
    if (error.code === '23505') {
      status = 409;
      code = 'CONFLICT';
      message = 'A record with those details already exists';
    } else if (error.code === '23503') {
      status = 409;
      code = 'CONFLICT';
      message = 'Related record does not exist';
    } else if (error.code === '23514') {
      status = 400;
      code = 'VALIDATION_ERROR';
      message = 'A database constraint rejected the request';
    } else if (error.code === '22P02') {
      status = 400;
      code = 'VALIDATION_ERROR';
      message = 'Malformed identifier';
    }
  }

  if (status >= 500) {
    req.log?.error({ err: error }, 'Unhandled request error');
    if (!config.isProduction && error instanceof Error) {
      message = error.message;
    }
  } else {
    req.log?.warn({ err: error, status, code }, 'Request rejected');
  }

  res.status(status).json({
    error: {
      code,
      message,
      details,
    },
    requestId: req.id,
  });
};
