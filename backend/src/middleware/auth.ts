import type { RequestHandler } from 'express';
import { pool } from '../db/pool.js';
import { ApiError } from '../lib/http.js';
import { extractBearerToken, getTokenVerifier } from '../lib/neon-auth.js';
import { resolveLocalUser } from '../modules/auth/identity.service.js';

export const optionalAuth: RequestHandler = async (req, _res, next) => {
  const token = extractBearerToken(req.header('authorization'));
  if (!token) {
    next();
    return;
  }

  // A presented token that fails verification is an error, not an anonymous
  // request. Silently downgrading would hide expired sessions and bad clients.
  const claims = await getTokenVerifier().verify(token);
  const user = await resolveLocalUser(claims);

  req.auth = {
    sessionId: null,
    expiresAt: claims.expiresAt.toISOString(),
    user,
  };

  next();
};

export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!req.auth) {
    next(new ApiError(401, 'UNAUTHENTICATED', 'Authentication required'));
    return;
  }
  next();
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const requireEscrowAccess: RequestHandler = async (req, _res, next) => {
  const rawId = req.params.id;
  const escrowId = Array.isArray(rawId) ? rawId[0] : rawId;
  if (!escrowId || !UUID_RE.test(escrowId)) {
    next(new ApiError(404, 'NOT_FOUND', 'Escrow not found'));
    return;
  }

  const result = await pool.query(
    `SELECT e.id,
            e.transaction_code,
            e.status,
            e.buyer_id,
            e.creator_id,
            m.role
       FROM escrows e
       JOIN escrow_members m ON m.escrow_id = e.id AND m.user_id = $1
      WHERE e.id = $2`,
    [req.auth!.user.id, escrowId],
  );

  const row = result.rows[0];
  if (!row) {
    next(new ApiError(404, 'NOT_FOUND', 'Escrow not found'));
    return;
  }

  req.escrow = {
    id: row.id,
    transactionCode: row.transaction_code,
    status: row.status,
    buyerId: row.buyer_id ?? null,
    creatorId: row.creator_id,
  };
  req.membership = { role: row.role };
  next();
};

export function requireEscrowRole(role: 'buyer' | 'creator'): RequestHandler {
  return (req, _res, next) => {
    if (req.membership?.role !== role) {
      next(new ApiError(403, 'FORBIDDEN', `Only the ${role} can perform this action`));
      return;
    }
    next();
  };
}
