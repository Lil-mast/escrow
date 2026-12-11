import type { Response } from 'express';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface Pagination {
  limit: number;
  offset: number;
  total: number;
  hasMore: boolean;
}

export function sendData<T>(res: Response, payload: T, status = 200): void {
  res.status(status).json({ data: payload });
}

export function sendCollection<T>(res: Response, items: T[], pagination: Pagination): void {
  res.json({ data: items, pagination });
}

export function paginationFor(limit: number, offset: number, total: number): Pagination {
  return {
    limit,
    offset,
    total,
    hasMore: offset + limit < total,
  };
}
