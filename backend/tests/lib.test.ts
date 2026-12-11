import { describe, expect, it } from 'vitest';
import { formatCents, toCsv } from '../src/lib/csv.ts';
import { paginationFor } from '../src/lib/http.ts';
import { extractBearerToken } from '../src/lib/neon-auth.ts';

describe('bearer tokens', () => {
  it('extracts a bearer token case-insensitively', () => {
    expect(extractBearerToken('Bearer abc.def.ghi')).toBe('abc.def.ghi');
    expect(extractBearerToken('bearer   token-value')).toBe('token-value');
  });

  it('rejects missing, empty, and non-bearer authorization headers', () => {
    expect(extractBearerToken(undefined)).toBeNull();
    expect(extractBearerToken('')).toBeNull();
    expect(extractBearerToken('Bearer   ')).toBeNull();
    expect(extractBearerToken('Basic dXNlcjpwYXNz')).toBeNull();
  });
});

describe('CSV serialization', () => {
  it('escapes commas, quotes, and newlines', () => {
    const csv = toCsv(
      [
        { header: 'Name', value: (row: { name: string; note: string }) => row.name },
        { header: 'Note', value: (row: { name: string; note: string }) => row.note },
      ],
      [{ name: 'Vance, Julian', note: 'Said "hello"\nnext line' }],
    );

    expect(csv).toBe('Name,Note\r\n"Vance, Julian","Said ""hello""\nnext line"\r\n');
  });

  it('formats cents without floating point drift', () => {
    expect(formatCents(450_000)).toBe('4500.00');
    expect(formatCents(1)).toBe('0.01');
    expect(formatCents(0)).toBe('0.00');
  });
});

describe('pagination', () => {
  it('computes hasMore from the total', () => {
    expect(paginationFor(20, 0, 45)).toEqual({ limit: 20, offset: 0, total: 45, hasMore: true });
    expect(paginationFor(20, 40, 45)).toEqual({ limit: 20, offset: 40, total: 45, hasMore: false });
  });

  it('does not report more pages on an exact boundary', () => {
    expect(paginationFor(20, 20, 40).hasMore).toBe(false);
  });
});
