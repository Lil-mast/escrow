import { pool } from '../../db/pool.js';
import { ApiError } from '../../lib/http.js';
import { mapUserRow, toIso, type PublicUser } from '../../lib/serializers.js';

export interface PayoutMethod {
  id: string;
  type: 'bank' | 'crypto' | 'paypal' | 'wise' | 'other';
  label: string;
  details: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface AccountPayload {
  user: PublicUser;
  stats: {
    activeVaults: number;
    activeTotalCents: number;
    completedVaults: number;
    settledTotalCents: number;
    disputeRate: number;
    avgReleaseDays: number;
    rating: number;
  };
  payoutMethods: PayoutMethod[];
  counterparties: Array<{
    id: string;
    name: string;
    accountId: string;
    avatarUrl: string | null;
    trustLevel: string;
    escrowCount: number;
  }>;
  securityActivity: Array<{
    id: string;
    label: string;
    detail: string;
    ip: string | null;
    createdAt: string;
    lastUsedAt: string;
    current: boolean;
  }>;
}

function mapPayoutMethod(row: Record<string, any>): PayoutMethod {
  return {
    id: row.id,
    type: row.type,
    label: row.label,
    details: row.details,
    status: row.status,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

export async function getAccount(userId: string): Promise<AccountPayload> {
  const [userResult, statsResult, payoutResult, counterpartyResult, securityResult] =
    await Promise.all([
      pool.query('SELECT * FROM users WHERE id = $1', [userId]),
      pool.query(
        `SELECT
           count(*) FILTER (WHERE e.status = 'locked')::int AS active_vaults,
           coalesce(sum(e.amount_cents) FILTER (WHERE e.status = 'locked'), 0) AS active_total,
           count(*) FILTER (WHERE e.status = 'completed')::int AS completed_vaults,
           coalesce(sum(e.amount_cents) FILTER (WHERE e.status = 'completed'), 0) AS settled_total,
           count(*)::int AS total_vaults,
           count(*) FILTER (WHERE e.status = 'disputed')::int AS disputed_vaults,
           coalesce(avg(extract(epoch FROM (e.updated_at - e.created_at)) / 86400)
             FILTER (WHERE e.status = 'completed'), 0) AS avg_release_days
         FROM escrows e
         JOIN escrow_members m ON m.escrow_id = e.id AND m.user_id = $1`,
        [userId],
      ),
      pool.query('SELECT * FROM payout_methods WHERE user_id = $1 ORDER BY created_at ASC', [userId]),
      pool.query(
        `SELECT u.id, u.name, u.account_id, u.avatar_url, u.trust_level, count(*)::int AS escrow_count
           FROM escrow_members me
           JOIN escrow_members other ON other.escrow_id = me.escrow_id AND other.user_id <> me.user_id
           JOIN users u ON u.id = other.user_id
          WHERE me.user_id = $1
          GROUP BY u.id, u.name, u.account_id, u.avatar_url, u.trust_level
          ORDER BY escrow_count DESC, u.name ASC
          LIMIT 10`,
        [userId],
      ),
      pool.query(
        `SELECT s.id,
                s."userAgent" AS user_agent,
                s."ipAddress" AS ip,
                s."createdAt" AS created_at,
                s."updatedAt" AS last_used_at,
                s."expiresAt" AS expires_at
           FROM neon_auth.session s
           JOIN users u ON u.auth_user_id = s."userId"
          WHERE u.id = $1
          ORDER BY s."createdAt" DESC
          LIMIT 20`,
        [userId],
      ),
    ]);

  const userRow = userResult.rows[0];
  if (!userRow) throw new ApiError(404, 'NOT_FOUND', 'Account not found');

  const stats = statsResult.rows[0] ?? {};
  const totalVaults = Number(stats.total_vaults ?? 0);
  const disputedVaults = Number(stats.disputed_vaults ?? 0);
  const avgReleaseDays = Number(stats.avg_release_days ?? 0);

  return {
    user: mapUserRow(userRow),
    stats: {
      activeVaults: Number(stats.active_vaults ?? 0),
      activeTotalCents: Number(stats.active_total ?? 0),
      completedVaults: Number(stats.completed_vaults ?? 0),
      settledTotalCents: Number(stats.settled_total ?? 0),
      disputeRate: totalVaults === 0 ? 0 : Math.round((disputedVaults / totalVaults) * 1000) / 10,
      avgReleaseDays: Math.round(avgReleaseDays * 10) / 10,
      rating: 99,
    },
    payoutMethods: payoutResult.rows.map(mapPayoutMethod),
    counterparties: counterpartyResult.rows.map((row) => ({
      id: row.id,
      name: row.name,
      accountId: row.account_id,
      avatarUrl: row.avatar_url ?? null,
      trustLevel: row.trust_level,
      escrowCount: Number(row.escrow_count),
    })),
    securityActivity: securityResult.rows.map((row, index) => ({
      id: row.id,
      label: 'Signed in',
      detail: row.user_agent ?? 'Unknown device',
      ip: row.ip ?? null,
      createdAt: toIso(row.created_at),
      lastUsedAt: toIso(row.last_used_at),
      // The JWT does not carry a session id; the newest session is current.
      current: index === 0,
    })),
  };
}

export async function updateProfile(
  userId: string,
  input: { name?: string; roleTitle?: string; avatarUrl?: string | null },
): Promise<PublicUser> {
  const sets: string[] = [];
  const params: unknown[] = [];

  if (input.name !== undefined) {
    params.push(input.name.trim());
    sets.push(`name = $${params.length}`);
  }
  if (input.roleTitle !== undefined) {
    params.push(input.roleTitle.trim());
    sets.push(`role_title = $${params.length}`);
  }
  if (input.avatarUrl !== undefined) {
    params.push(input.avatarUrl);
    sets.push(`avatar_url = $${params.length}`);
  }

  if (sets.length === 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'At least one field is required');
  }

  params.push(userId);
  const result = await pool.query(
    `UPDATE users SET ${sets.join(', ')} WHERE id = $${params.length} RETURNING *`,
    params,
  );

  const row = result.rows[0];
  if (!row) throw new ApiError(404, 'NOT_FOUND', 'Account not found');
  return mapUserRow(row);
}

export async function listPayoutMethods(userId: string): Promise<PayoutMethod[]> {
  const result = await pool.query(
    'SELECT * FROM payout_methods WHERE user_id = $1 ORDER BY created_at ASC',
    [userId],
  );
  return result.rows.map(mapPayoutMethod);
}

export async function addPayoutMethod(
  userId: string,
  input: { type: PayoutMethod['type']; label: string; details: string },
): Promise<PayoutMethod> {
  const result = await pool.query(
    `INSERT INTO payout_methods (user_id, type, label, details)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [userId, input.type, input.label.trim(), input.details.trim()],
  );
  return mapPayoutMethod(result.rows[0]!);
}

export async function deletePayoutMethod(userId: string, methodId: string): Promise<void> {
  const result = await pool.query('DELETE FROM payout_methods WHERE id = $1 AND user_id = $2', [
    methodId,
    userId,
  ]);
  if (!result.rowCount) {
    throw new ApiError(404, 'NOT_FOUND', 'Payout method not found');
  }
}

export async function getSecurityActivity(
  userId: string,
): Promise<AccountPayload['securityActivity']> {
  const result = await pool.query(
    `SELECT s.id,
            s."userAgent" AS user_agent,
            s."ipAddress" AS ip,
            s."createdAt" AS created_at,
            s."updatedAt" AS last_used_at,
            s."expiresAt" AS expires_at
       FROM neon_auth.session s
       JOIN users u ON u.auth_user_id = s."userId"
      WHERE u.id = $1
      ORDER BY s."createdAt" DESC
      LIMIT 20`,
    [userId],
  );

  return result.rows.map((row, index) => ({
    id: row.id,
    label: 'Signed in',
    detail: row.user_agent ?? 'Unknown device',
    ip: row.ip ?? null,
    createdAt: toIso(row.created_at),
    lastUsedAt: toIso(row.last_used_at),
    current: index === 0,
  }));
}
