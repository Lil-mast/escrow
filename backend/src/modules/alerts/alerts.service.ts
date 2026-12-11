import { pool } from '../../db/pool.js';
import { ApiError } from '../../lib/http.js';
import { toIso } from '../../lib/serializers.js';

export interface Alert {
  id: string;
  title: string;
  description: string;
  targetScreen: string | null;
  escrowId: string | null;
  readAt: string | null;
  createdAt: string;
}

function mapAlert(row: Record<string, any>): Alert {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    targetScreen: row.target_screen ?? null,
    escrowId: row.escrow_id ?? null,
    readAt: row.read_at ? toIso(row.read_at) : null,
    createdAt: toIso(row.created_at),
  };
}

export async function listAlerts(userId: string, unreadOnly: boolean): Promise<Alert[]> {
  const result = await pool.query(
    `SELECT * FROM alerts
      WHERE user_id = $1
        AND ($2::boolean = false OR read_at IS NULL)
      ORDER BY created_at DESC
      LIMIT 100`,
    [userId, unreadOnly],
  );
  return result.rows.map(mapAlert);
}

export async function markAlertRead(userId: string, alertId: string): Promise<void> {
  const result = await pool.query(
    'UPDATE alerts SET read_at = now() WHERE id = $1 AND user_id = $2 AND read_at IS NULL',
    [alertId, userId],
  );
  if (!result.rowCount) {
    // It may already be read; only 404 when the alert is not the caller's.
    const exists = await pool.query('SELECT 1 FROM alerts WHERE id = $1 AND user_id = $2', [
      alertId,
      userId,
    ]);
    if (!exists.rowCount) {
      throw new ApiError(404, 'NOT_FOUND', 'Alert not found');
    }
  }
}

export async function markAllAlertsRead(userId: string): Promise<number> {
  const result = await pool.query(
    'UPDATE alerts SET read_at = now() WHERE user_id = $1 AND read_at IS NULL',
    [userId],
  );
  return result.rowCount ?? 0;
}
