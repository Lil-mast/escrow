import { pool } from '../../db/pool.js';
import { mapEscrowSummary, toIso, type EscrowStatus, type EscrowSummary } from '../../lib/serializers.js';

export interface ActivityFilters {
  status: EscrowStatus | 'all';
  q?: string;
  mineOnly: boolean;
  limit: number;
  offset: number;
}

export interface ActivityItem {
  id: string;
  message: string;
  createdAt: string;
  escrowId: string | null;
  transactionCode: string | null;
  status: EscrowStatus | null;
}

function filters(
  userId: string,
  input: Pick<ActivityFilters, 'status' | 'q' | 'mineOnly'>,
): { where: string; params: unknown[] } {
  const params: unknown[] = [userId];
  const conditions = ['a.user_id = $1'];

  if (input.mineOnly) conditions.push('e.creator_id = $1');

  if (input.status !== 'all') {
    params.push(input.status);
    conditions.push(`e.status = $${params.length}`);
  }

  const q = input.q?.trim();
  if (q) {
    params.push(`%${q}%`);
    const placeholder = `$${params.length}`;
    conditions.push(
      `(a.message ILIKE ${placeholder} OR e.title ILIKE ${placeholder} OR e.transaction_code ILIKE ${placeholder})`,
    );
  }

  return { where: conditions.join(' AND '), params };
}

export async function listActivity(
  userId: string,
  input: ActivityFilters,
): Promise<{ items: ActivityItem[]; total: number }> {
  const { where, params } = filters(userId, input);

  const [rows, count] = await Promise.all([
    pool.query(
      `SELECT a.id, a.message, a.created_at, a.escrow_id, e.transaction_code, e.status
         FROM activity_log a
         JOIN escrows e ON e.id = a.escrow_id
         JOIN escrow_members m ON m.escrow_id = e.id AND m.user_id = $1
        WHERE ${where}
        ORDER BY a.created_at DESC
        LIMIT ${input.limit} OFFSET ${input.offset}`,
      params,
    ),
    pool.query(
      `SELECT count(*)::int AS total
         FROM activity_log a
         JOIN escrows e ON e.id = a.escrow_id
         JOIN escrow_members m ON m.escrow_id = e.id AND m.user_id = $1
        WHERE ${where}`,
      params,
    ),
  ]);

  return {
    items: rows.rows.map((row) => ({
      id: row.id,
      message: row.message,
      createdAt: toIso(row.created_at),
      escrowId: row.escrow_id ?? null,
      transactionCode: row.transaction_code ?? null,
      status: row.status ?? null,
    })),
    total: Number(count.rows[0]?.total ?? 0),
  };
}

export async function exportActivityRows(
  userId: string,
  input: Pick<ActivityFilters, 'status' | 'q' | 'mineOnly'>,
): Promise<EscrowSummary[]> {
  const params: unknown[] = [userId];
  const conditions = [input.mineOnly ? 'e.creator_id = $1' : 'm.user_id = $1'];

  if (input.status !== 'all') {
    params.push(input.status);
    conditions.push(`e.status = $${params.length}`);
  }

  const q = input.q?.trim();
  if (q) {
    params.push(`%${q}%`);
    const placeholder = `$${params.length}`;
    conditions.push(
      `(e.title ILIKE ${placeholder} OR e.transaction_code ILIKE ${placeholder} OR e.buyer_name ILIKE ${placeholder})`,
    );
  }

  const rows = await pool.query(
    `SELECT e.*, c.name AS creator_name
       FROM escrows e
       JOIN escrow_members m ON m.escrow_id = e.id AND m.user_id = $1
       JOIN users c ON c.id = e.creator_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY e.created_at DESC
      LIMIT 5000`,
    params,
  );

  return rows.rows.map(mapEscrowSummary);
}
