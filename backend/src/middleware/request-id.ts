import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

const MAX_REQUEST_ID_LENGTH = 100;

export const requestId: RequestHandler = (req, res, next) => {
  const provided = req.header('x-request-id');
  req.id =
    provided && provided.length > 0 && provided.length <= MAX_REQUEST_ID_LENGTH
      ? provided
      : randomUUID();
  res.setHeader('X-Request-Id', req.id);
  next();
};
