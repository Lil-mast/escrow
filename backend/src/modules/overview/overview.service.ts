import { pool } from '../../db/pool.js';
import { mapEscrowSummary, toIso, type EscrowSummary } from '../../lib/serializers.js';

export interface Overview {
  activeVaults: number;
  activeTotalCents: number;
  completedVaults: number;
  settledTotalCents: number;
  monthly: Array<{ month: string; settledCents: number; lockedCents: number }>;
  recentActivity: Array<{
    id: string;
    message: string;
    createdAt: string;
    escrowId: string | null;
  }>;
  recentCompleted: EscrowSummary[];
}

export async function getOverview(userId: string): Promise<Overview> {
  const [totals, monthly, activity, completed] = await Promise.all([
    pool.query(
      `SELECT
         count(*) FILTER (WHERE e.status = 'locked')::int AS active_vaults,
         coalesce(sum(e.amount_cents) FILTER (WHERE e.status = 'locked'), 0) AS active_total,
         count(*) FILTER (WHERE e.status = 'completed')::int AS completed_vaults,
         coalesce(sum(e.amount_cents) FILTER (WHERE e.status = 'completed'), 0) AS settled_total
       FROM escrows e
       JOIN escrow_members m ON m.escrow_id = e.id AND m.user_id = $1`,
      [userId],
    ),
    pool.query(
      `SELECT
         to_char(date_trunc('month', e.created_at), 'Mon') AS month,
         date_trunc('month', e.created_at) AS month_start,
         coalesce(sum(e.amount_cents) FILTER (WHERE e.status = 'completed'), 0) AS settled_cents,
         coalesce(sum(e.amount_cents) FILTER (WHERE e.status = 'locked'), 0) AS locked_cents
       FROM escrows e
       JOIN escrow_members m ON m.escrow_id = e.id AND m.user_id = $1
      WHERE e.created_at >= date_trunc('month', now()) - interval '5 months'
      GROUP BY 1, 2
      ORDER BY 2 ASC`,
      [userId],
    ),
    pool.query(
      `SELECT a.id, a.message, a.created_at, a.escrow_id
         FROM activity_log a
         JOIN escrows e ON e.id = a.escrow_id
         JOIN escrow_members m ON m.escrow_id = e.id AND m.user_id = $1
        WHERE a.user_id = $1
        ORDER BY a.created_at DESC
        LIMIT 5`,
      [userId],
    ),
    pool.query(
      `SELECT e.*, c.name AS creator_name
         FROM escrows e
         JOIN escrow_members m ON m.escrow_id = e.id AND m.user_id = $1
         JOIN users c ON c.id = e.creator_id
        WHERE e.status = 'completed'
        ORDER BY e.updated_at DESC
        LIMIT 5`,
      [userId],
    ),
  ]);

  const row = totals.rows[0] ?? {};

  return {
    activeVaults: Number(row.active_vaults ?? 0),
    activeTotalCents: Number(row.active_total ?? 0),
    completedVaults: Number(row.completed_vaults ?? 0),
    settledTotalCents: Number(row.settled_total ?? 0),
    monthly: monthly.rows.map((month) => ({
      month: month.month,
      settledCents: Number(month.settled_cents),
      lockedCents: Number(month.locked_cents),
    })),
    recentActivity: activity.rows.map((event) => ({
      id: event.id,
      message: event.message,
      createdAt: toIso(event.created_at),
      escrowId: event.escrow_id ?? null,
    })),
    recentCompleted: completed.rows.map((escrow) => mapEscrowSummary(escrow)),
  };
}
