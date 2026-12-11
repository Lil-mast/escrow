import { randomInt } from 'node:crypto';
import { pool, withTransaction } from '../../db/pool.js';
import { ApiError } from '../../lib/http.js';
import {
  feeCents,
  mapEscrowSummary,
  mapMilestoneRow,
  mapTimelineRow,
  type EscrowDetail,
  type EscrowStatus,
  type EscrowSummary,
  type MembershipRole,
} from '../../lib/serializers.js';

export interface EscrowFilters {
  status: EscrowStatus | 'all';
  q?: string;
  limit: number;
  offset: number;
}

export interface CreateEscrowInput {
  title?: string;
  buyerName: string;
  buyerEmail?: string;
  creatorEmail?: string;
  fundingSource?: string;
  deliveryWindowDays: 7 | 14 | 30;
  notes?: string;
  items: Array<{
    title: string;
    subtitle?: string;
    amountCents: number;
  }>;
}

export interface VerifyDeliveryInput {
  milestoneId?: string;
  note?: string;
}

export interface DisputeInput {
  reason: string;
}

function buildWhere(
  userId: string,
  filters: Pick<EscrowFilters, 'status' | 'q'>,
  mineOnly = false,
): { where: string; params: unknown[] } {
  const params: unknown[] = [userId];
  const conditions = [mineOnly ? 'e.creator_id = $1' : 'm.user_id = $1'];

  if (filters.status !== 'all') {
    params.push(filters.status);
    conditions.push(`e.status = $${params.length}`);
  }

  const q = filters.q?.trim();
  if (q) {
    params.push(`%${q}%`);
    const placeholder = `$${params.length}`;
    conditions.push(
      `(e.title ILIKE ${placeholder} OR e.transaction_code ILIKE ${placeholder} OR e.buyer_name ILIKE ${placeholder})`,
    );
  }

  return { where: conditions.join(' AND '), params };
}

function listQuery(where: string, limit: number, offset: number): string {
  return `SELECT e.*, c.name AS creator_name
            FROM escrows e
            JOIN escrow_members m ON m.escrow_id = e.id AND m.user_id = $1
            JOIN users c ON c.id = e.creator_id
           WHERE ${where}
           ORDER BY e.created_at DESC
           LIMIT ${limit} OFFSET ${offset}`;
}

export async function listEscrows(
  userId: string,
  filters: EscrowFilters,
): Promise<{ items: EscrowSummary[]; total: number }> {
  const { where, params } = buildWhere(userId, filters);
  const [rows, count] = await Promise.all([
    pool.query(listQuery(where, filters.limit, filters.offset), params),
    pool.query(
      `SELECT count(*)::int AS total
         FROM escrows e
         JOIN escrow_members m ON m.escrow_id = e.id AND m.user_id = $1
        WHERE ${where}`,
      params,
    ),
  ]);

  return {
    items: rows.rows.map(mapEscrowSummary),
    total: Number(count.rows[0]?.total ?? 0),
  };
}

export async function exportEscrows(userId: string, filters: EscrowFilters): Promise<EscrowSummary[]> {
  const { where, params } = buildWhere(userId, filters);
  const result = await pool.query(listQuery(where, Math.min(filters.limit, 5_000), 0), params);
  return result.rows.map(mapEscrowSummary);
}

export async function getEscrowDetail(
  userId: string,
  escrowId: string,
): Promise<EscrowDetail> {
  const escrowResult = await pool.query(
    `SELECT e.*, c.name AS creator_name, m.role
       FROM escrows e
       JOIN users c ON c.id = e.creator_id
       JOIN escrow_members m ON m.escrow_id = e.id AND m.user_id = $2
      WHERE e.id = $1`,
    [escrowId, userId],
  );
  const row = escrowResult.rows[0];
  if (!row) throw new ApiError(404, 'NOT_FOUND', 'Escrow not found');

  const [milestones, timeline] = await Promise.all([
    pool.query('SELECT * FROM milestones WHERE escrow_id = $1 ORDER BY position ASC', [escrowId]),
    pool.query(
      'SELECT * FROM escrow_events WHERE escrow_id = $1 ORDER BY created_at DESC, id DESC',
      [escrowId],
    ),
  ]);

  const summary = mapEscrowSummary(row);
  return {
    ...summary,
    feeCents: feeCents(summary.amountCents, summary.feeBps),
    notes: row.notes ?? null,
    membership: { role: row.role as MembershipRole },
    milestones: milestones.rows.map(mapMilestoneRow),
    timeline: timeline.rows.map(mapTimelineRow),
  };
}

async function nextTransactionCode(client: import('pg').PoolClient): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = `TV-${randomInt(1_000, 10_000)}`;
    const taken = await client.query('SELECT 1 FROM escrows WHERE transaction_code = $1', [candidate]);
    if (!taken.rowCount) return candidate;
  }
  throw new ApiError(409, 'CONFLICT', 'Could not allocate a transaction code');
}

export async function createEscrow(
  input: CreateEscrowInput,
  actor: { id: string; name: string; email: string },
): Promise<EscrowDetail> {
  const amountCents = input.items.reduce((sum, item) => sum + item.amountCents, 0);
  const title = input.title?.trim() || input.items[0]!.title;
  const buyerName = input.buyerName.trim();
  const buyerEmail = input.buyerEmail?.trim().toLowerCase();
  const creatorEmail = input.creatorEmail?.trim().toLowerCase();

  let creatorId = actor.id;
  let buyerId: string | null = null;

  if (creatorEmail) {
    // Buyer-initiated vault: the caller funds and the invited creator receives.
    if (creatorEmail === actor.email.trim().toLowerCase()) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'The creator must be a different account');
    }

    const creatorRow = await pool.query('SELECT id FROM users WHERE lower(email) = lower($1)', [
      creatorEmail,
    ]);
    const found = creatorRow.rows[0]?.id as string | undefined;
    if (!found) {
      throw new ApiError(404, 'NOT_FOUND', 'Creator account not found');
    }

    creatorId = found;
    buyerId = actor.id;
  } else if (buyerEmail) {
    // Creator-initiated vault: the caller creates and an optional buyer is invited.
    const buyer = await pool.query('SELECT id FROM users WHERE lower(email) = lower($1)', [buyerEmail]);
    const found = buyer.rows[0]?.id ?? null;
    buyerId = found === actor.id ? null : found;
  }

  const escrowId = await withTransaction(async (client) => {
    const transactionCode = await nextTransactionCode(client);

    const inserted = await client.query(
      `INSERT INTO escrows (
         transaction_code, title, detail_title, buyer_id, buyer_name, creator_id,
         amount_cents, currency, fee_bps, status, sub_status_label, progress_percent,
         milestones_count, deposit_type, inspection_window_days, settlement_rail,
         delivery_label, notes
       ) VALUES (
         $1, $2, $2, $3, $4, $5,
         $6, 'KES', 100, 'locked', 'Funded', 0,
         $7, 'Encrypted Ksh Escrow', $8, 'Verified Banking Partner',
         '1% fee included', $9
       )
       RETURNING id`,
      [
        transactionCode,
        title,
        buyerId,
        buyerName,
        creatorId,
        amountCents,
        input.items.length,
        input.deliveryWindowDays,
        input.notes?.trim() ?? null,
      ],
    );

    const id = inserted.rows[0]!.id as string;

    for (const [index, item] of input.items.entries()) {
      await client.query(
        `INSERT INTO milestones (escrow_id, position, title, subtitle, amount_cents, status, due_at)
         VALUES ($1, $2, $3, $4, $5, 'pending', now() + make_interval(days => $6::int))`,
        [id, index + 1, item.title.trim(), item.subtitle?.trim() ?? null, item.amountCents, input.deliveryWindowDays],
      );
    }

    await client.query(
      `INSERT INTO escrow_members (escrow_id, user_id, role)
       VALUES ($1, $2, 'creator')`,
      [id, creatorId],
    );

    if (buyerId) {
      await client.query(
        `INSERT INTO escrow_members (escrow_id, user_id, role)
         VALUES ($1, $2, 'buyer')`,
        [id, buyerId],
      );
    }

    await client.query(
      `INSERT INTO escrow_events (escrow_id, actor_user_id, type, actor_label, description, tone)
       VALUES ($1, $2, 'escrow_locked', $3, $4, 'primary')`,
      [
        id,
        actor.id,
        `${buyerName} funded the vault`,
        `Encrypted deposit of ${(amountCents / 100).toFixed(2)} KES established`,
      ],
    );

    await client.query(
      `INSERT INTO activity_log (user_id, escrow_id, message)
       SELECT m.user_id, $1, $2
         FROM escrow_members m
        WHERE m.escrow_id = $1`,
      [id, `${buyerName} funded ${title} (${transactionCode})`],
    );

    return id;
  });

  return getEscrowDetail(actor.id, escrowId);
}

export async function verifyDelivery(
  userId: string,
  escrowId: string,
  role: MembershipRole,
  actorName: string,
  input: VerifyDeliveryInput,
): Promise<EscrowDetail> {
  await withTransaction(async (client) => {
    const locked = await client.query('SELECT * FROM escrows WHERE id = $1 FOR UPDATE', [escrowId]);
    const escrow = locked.rows[0];
    if (!escrow) throw new ApiError(404, 'NOT_FOUND', 'Escrow not found');
    if (escrow.status !== 'locked') {
      throw new ApiError(409, 'CONFLICT', 'Delivery can only be verified on a funded vault');
    }

    if (input.milestoneId) {
      const updated = await client.query(
        `UPDATE milestones
            SET status = 'verified', verified_at = now()
          WHERE id = $1 AND escrow_id = $2 AND status <> 'released'
          RETURNING id`,
        [input.milestoneId, escrowId],
      );
      if (!updated.rowCount) {
        throw new ApiError(404, 'NOT_FOUND', 'Milestone not found');
      }
    }

    await client.query(
      `UPDATE escrows
          SET progress_percent = LEAST(100, progress_percent + 15)
        WHERE id = $1`,
      [escrowId],
    );

    await client.query(
      `INSERT INTO escrow_events (escrow_id, actor_user_id, type, actor_label, description, tone)
       VALUES ($1, $2, 'delivery_verified', $3, $4, 'success')`,
      [
        escrowId,
        userId,
        `${actorName} verified`,
        input.note?.trim() || 'Mutual delivery milestone inspection confirmed',
      ],
    );

    await client.query(
      `INSERT INTO activity_log (user_id, escrow_id, message)
       SELECT m.user_id, $1, $2
         FROM escrow_members m
        WHERE m.escrow_id = $1`,
      [escrowId, `${actorName} verified delivery for ${escrow.title}`],
    );
  });

  return getEscrowDetail(userId, escrowId);
}

export async function releaseFunds(
  userId: string,
  escrowId: string,
  actorName: string,
): Promise<EscrowDetail> {
  await withTransaction(async (client) => {
    const locked = await client.query('SELECT * FROM escrows WHERE id = $1 FOR UPDATE', [escrowId]);
    const escrow = locked.rows[0];
    if (!escrow) throw new ApiError(404, 'NOT_FOUND', 'Escrow not found');
    if (escrow.status !== 'locked') {
      throw new ApiError(409, 'CONFLICT', 'Only a funded vault can be released');
    }

    await client.query(
      `UPDATE escrows
          SET status = 'completed',
              sub_status_label = 'Settled',
              progress_percent = 100
        WHERE id = $1`,
      [escrowId],
    );

    await client.query(
      `UPDATE milestones SET status = 'released' WHERE escrow_id = $1`,
      [escrowId],
    );

    await client.query(
      `INSERT INTO escrow_events (escrow_id, actor_user_id, type, actor_label, description, tone)
       VALUES ($1, $2, 'funds_released', $3, 'Funds released to the creator payout account', 'success')`,
      [escrowId, userId, `${actorName} released funds`],
    );

    await client.query(
      `INSERT INTO activity_log (user_id, escrow_id, message)
       SELECT m.user_id, $1, $2
         FROM escrow_members m
        WHERE m.escrow_id = $1`,
      [escrowId, `${actorName} released funds for ${escrow.title}`],
    );
  });

  return getEscrowDetail(userId, escrowId);
}

export async function openDispute(
  userId: string,
  escrowId: string,
  actorName: string,
  input: DisputeInput,
): Promise<EscrowDetail> {
  await withTransaction(async (client) => {
    const locked = await client.query('SELECT * FROM escrows WHERE id = $1 FOR UPDATE', [escrowId]);
    const escrow = locked.rows[0];
    if (!escrow) throw new ApiError(404, 'NOT_FOUND', 'Escrow not found');
    if (escrow.status !== 'locked') {
      throw new ApiError(409, 'CONFLICT', 'Only a funded vault can be disputed');
    }

    await client.query(
      `UPDATE escrows
          SET status = 'disputed',
              sub_status_label = 'Under Review'
        WHERE id = $1`,
      [escrowId],
    );

    await client.query(
      `INSERT INTO escrow_events (escrow_id, actor_user_id, type, actor_label, description, tone)
       VALUES ($1, $2, 'dispute_opened', $3, $4, 'danger')`,
      [escrowId, userId, `${actorName} opened a dispute`, input.reason.trim()],
    );

    await client.query(
      `INSERT INTO activity_log (user_id, escrow_id, message)
       SELECT m.user_id, $1, $2
         FROM escrow_members m
        WHERE m.escrow_id = $1`,
      [escrowId, `${actorName} opened a dispute on ${escrow.title}`],
    );
  });

  return getEscrowDetail(userId, escrowId);
}

export async function getAudit(userId: string, escrowId: string): Promise<Record<string, unknown>> {
  const detail = await getEscrowDetail(userId, escrowId);
  return {
    exportedAt: new Date().toISOString(),
    transactionCode: detail.transactionCode,
    title: detail.title,
    status: detail.status,
    buyerName: detail.buyerName,
    creatorName: detail.creatorName,
    amountCents: detail.amountCents,
    currency: detail.currency,
    feeBps: detail.feeBps,
    feeCents: detail.feeCents,
    depositType: detail.depositType,
    inspectionWindowDays: detail.inspectionWindowDays,
    settlementRail: detail.settlementRail,
    milestones: detail.milestones,
    timeline: detail.timeline,
  };
}
