import { describe, expect, it } from 'vitest';
import { formatCents, toCsv } from '../src/lib/csv.ts';
import { paginationFor } from '../src/lib/http.ts';
import { hashPassword, verifyPassword } from '../src/lib/password.ts';
import { generateSessionToken, hashSessionToken } from '../src/lib/session.ts';

describe('password hashing', () => {
  it('verifies the original password', async () => {
    const hash = await hashPassword('correct horse battery staple');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(await verifyPassword('correct horse battery staple', hash)).toBe(true);
  });

  it('rejects a wrong password', async () => {
    const hash = await hashPassword('correct horse battery staple');
    expect(await verifyPassword('wrong password', hash)).toBe(false);
  });

  it('uses a unique salt per hash', async () => {
    const [a, b] = await Promise.all([hashPassword('same password'), hashPassword('same password')]);
    expect(a).not.toBe(b);
  });

  it('rejects malformed stored hashes', async () => {
    expect(await verifyPassword('anything', 'not-a-hash')).toBe(false);
    expect(await verifyPassword('anything', 'scrypt$bad')).toBe(false);
  });
});

describe('session tokens', () => {
  it('hashes deterministically without storing the raw token', () => {
    const token = generateSessionToken();
    expect(token.length).toBeGreaterThan(30);
    expect(hashSessionToken(token)).toBe(hashSessionToken(token));
    expect(hashSessionToken(token)).not.toBe(token);
  });

  it('generates distinct tokens', () => {
    expect(generateSessionToken()).not.toBe(generateSessionToken());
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
  });
});

describe('pagination', () => {
  it('computes hasMore from the total', () => {
    expect(paginationFor(20, 0, 45)).toEqual({ limit: 20, offset: 0, total: 45, hasMore: true });
    expect(paginationFor(20, 40, 45)).toEqual({ limit: 20, offset: 40, total: 45, hasMore: false });
  });
});
