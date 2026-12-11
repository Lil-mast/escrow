import { randomInt } from 'node:crypto';
import { isIP } from 'node:net';
import { pool, withTransaction } from '../../db/pool.js';
import { ApiError } from '../../lib/http.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import { mapUserRow, type PublicUser } from '../../lib/serializers.js';
import {
  generateSessionToken,
  hashSessionToken,
  sessionExpiry,
} from '../../lib/session.js';

export interface AuthInput {
  email: string;
  password: string;
}

export interface RegisterInput extends AuthInput {
  name: string;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
  expiresAt: Date;
}

interface RequestMeta {
  userAgent?: string;
  ip?: string;
}

function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .map((part) => part[0])
    .filter((char): char is string => Boolean(char && /[a-z]/i.test(char)))
    .join('')
    .toUpperCase();
  return letters.slice(0, 2) || 'EM';
}

function generateAccountId(name: string): string {
  return `TV-${randomInt(10_000, 100_000)}-${initials(name)}`;
}

function normalizeIp(ip: string | undefined): string | null {
  if (!ip) return null;
  const withoutPrefix = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
  return isIP(withoutPrefix) ? withoutPrefix : null;
}

async function createSession(
  client: import('pg').Pool | import('pg').PoolClient,
  userId: string,
  meta: RequestMeta,
): Promise<{ token: string; expiresAt: Date }> {
  const token = generateSessionToken();
  const expiresAt = sessionExpiry();
  await client.query(
    `INSERT INTO sessions (user_id, token_hash, user_agent, ip, expires_at)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      userId,
      hashSessionToken(token),
      meta.userAgent?.slice(0, 500) ?? null,
      normalizeIp(meta.ip),
      expiresAt,
    ],
  );
  return { token, expiresAt };
}

export async function register(input: RegisterInput, meta: RequestMeta): Promise<AuthResult> {
  const passwordHash = await hashPassword(input.password);
  const email = input.email.trim().toLowerCase();

  return withTransaction(async (client) => {
    const existing = await client.query('SELECT 1 FROM users WHERE lower(email) = lower($1)', [email]);
    if (existing.rowCount && existing.rowCount > 0) {
      throw new ApiError(409, 'CONFLICT', 'An account with that email already exists');
    }

    const inserted = await client.query(
      `INSERT INTO users (email, password_hash, name, account_id)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [email, passwordHash, input.name.trim(), generateAccountId(input.name)],
    );

    const userRow = inserted.rows[0]!;
    const session = await createSession(client, userRow.id, meta);

    return {
      user: mapUserRow(userRow),
      token: session.token,
      expiresAt: session.expiresAt,
    };
  });
}

export async function login(input: AuthInput, meta: RequestMeta): Promise<AuthResult> {
  const email = input.email.trim().toLowerCase();
  const result = await pool.query('SELECT * FROM users WHERE lower(email) = lower($1)', [email]);
  const userRow = result.rows[0];

  if (!userRow) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const valid = await verifyPassword(input.password, userRow.password_hash);
  if (!valid) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const session = await createSession(pool, userRow.id, meta);

  return {
    user: mapUserRow(userRow),
    token: session.token,
    expiresAt: session.expiresAt,
  };
}

export async function logout(sessionId: string): Promise<void> {
  await pool.query('DELETE FROM sessions WHERE id = $1', [sessionId]);
}
