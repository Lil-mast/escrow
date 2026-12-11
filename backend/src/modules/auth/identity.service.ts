import { randomInt } from 'node:crypto';
import { withTransaction } from '../../db/pool.js';
import { ApiError } from '../../lib/http.js';
import { mapUserRow, type PublicUser } from '../../lib/serializers.js';
import type { AuthClaims } from '../../lib/neon-auth.js';

interface LocalUserInput {
  authUserId: string;
  email: string;
  name: string;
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

function displayName(input: LocalUserInput): string {
  if (input.name.trim()) return input.name.trim();
  const localPart = input.email.split('@')[0] ?? 'Escrow Member';
  return localPart.replace(/[._-]+/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
}

/**
 * Links a Managed Better Auth identity to a local user row.
 *
 * Existing seeded users are matched by email so their escrow history survives
 * the auth migration. New users get a local row on their first API request.
 */
export async function resolveLocalUser(claims: AuthClaims): Promise<PublicUser> {
  const email = claims.email.trim().toLowerCase();
  const name = displayName({
    authUserId: claims.userId,
    email,
    name: claims.name ?? '',
  });

  return withTransaction(async (client) => {
    // Serialize concurrent first requests for the same email.
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [email]);

    const byAuthId = await client.query('SELECT * FROM users WHERE auth_user_id = $1 LIMIT 1', [
      claims.userId,
    ]);
    if (byAuthId.rows[0]) return mapUserRow(byAuthId.rows[0]);

    const byEmail = await client.query(
      'SELECT * FROM users WHERE lower(email) = lower($1) FOR UPDATE LIMIT 1',
      [email],
    );
    const existing = byEmail.rows[0];

    if (existing) {
      if (existing.auth_user_id && existing.auth_user_id !== claims.userId) {
        throw new ApiError(
          409,
          'CONFLICT',
          'This email is already linked to another sign-in identity.',
        );
      }
      const linked = await client.query(
        'UPDATE users SET auth_user_id = $1 WHERE id = $2 RETURNING *',
        [claims.userId, existing.id],
      );
      return mapUserRow(linked.rows[0]!);
    }

    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        const inserted = await client.query(
          `INSERT INTO users (auth_user_id, email, name, account_id)
           VALUES ($1, $2, $3, $4)
           RETURNING *`,
          [claims.userId, email, name, generateAccountId(name)],
        );
        return mapUserRow(inserted.rows[0]!);
      } catch (error) {
        const code = (error as { code?: string }).code;
        if (code !== '23505') throw error;
      }
    }

    throw new ApiError(409, 'CONFLICT', 'Could not allocate a unique account id.');
  });
}
