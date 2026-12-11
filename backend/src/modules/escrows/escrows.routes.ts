import { Router } from 'express';
import { z } from 'zod';
import { sendCsv, formatCents, toCsv } from '../../lib/csv.js';
import { paginationFor, sendCollection, sendData } from '../../lib/http.js';
import { requireAuth, requireEscrowAccess, requireEscrowRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  createEscrow,
  exportEscrows,
  getAudit,
  getEscrowDetail,
  listEscrows,
  openDispute,
  releaseFunds,
  verifyDelivery,
  type CreateEscrowInput,
  type DisputeInput,
  type EscrowFilters,
  type VerifyDeliveryInput,
} from './escrows.service.js';

const statusSchema = z.preprocess(
  (value) => (typeof value === 'string' ? value.toLowerCase() : value),
  z.enum(['all', 'locked', 'completed', 'disputed']).default('all'),
);

const listQuerySchema = z.object({
  status: statusSchema,
  q: z.string().trim().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).max(10_000).default(0),
});

const exportQuerySchema = z.object({
  status: statusSchema,
  q: z.string().trim().max(200).optional(),
});

const createSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  buyerName: z.string().trim().min(1).max(160),
  buyerEmail: z.string().trim().email().max(254).optional(),
  creatorEmail: z.string().trim().email().max(254).optional(),
  fundingSource: z.string().trim().max(200).optional(),
  deliveryWindowDays: z.union([z.literal(7), z.literal(14), z.literal(30)]),
  notes: z.string().trim().max(2_000).optional(),
  items: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
        subtitle: z.string().trim().max(200).optional(),
        amountCents: z.coerce.number().int().positive().max(1_000_000_000_000),
      }),
    )
    .min(1)
    .max(20),
});

const verifySchema = z.object({
  milestoneId: z.string().uuid().optional(),
  note: z.string().trim().max(1_000).optional(),
});

const releaseSchema = z.object({
  confirmation: z.literal('RELEASE'),
});

const disputeSchema = z.object({
  reason: z.string().trim().min(3).max(1_000),
});

export const escrowsRouter = Router();

escrowsRouter.use(requireAuth);

escrowsRouter.get(
  '/export.csv',
  validate({ query: exportQuerySchema }),
  async (req, res) => {
    const query = req.validated!.query as Pick<EscrowFilters, 'status' | 'q'>;
    const rows = await exportEscrows(req.auth!.user.id, {
      status: query.status,
      q: query.q,
      limit: 5_000,
      offset: 0,
    });

    const csv = toCsv(
      [
        { header: 'Transaction ID', value: (row) => row.transactionCode },
        { header: 'Title', value: (row) => row.title },
        { header: 'Buyer', value: (row) => row.buyerName },
        { header: 'Creator', value: (row) => row.creatorName },
        { header: 'Amount', value: (row) => formatCents(row.amountCents) },
        { header: 'Currency', value: (row) => row.currency },
        { header: 'Fee', value: (row) => `${row.feeBps / 100}%` },
        { header: 'Status', value: (row) => row.status },
        { header: 'Deposit', value: (row) => row.depositType },
        { header: 'Inspection Window (days)', value: (row) => row.inspectionWindowDays },
        { header: 'Settlement Rail', value: (row) => row.settlementRail },
        { header: 'Created', value: (row) => row.createdAt },
        { header: 'Updated', value: (row) => row.updatedAt },
      ],
      rows,
    );

    sendCsv(res, 'escrows.csv', csv);
  },
);

escrowsRouter.get('/', validate({ query: listQuerySchema }), async (req, res) => {
  const query = req.validated!.query as EscrowFilters;
  const { items, total } = await listEscrows(req.auth!.user.id, query);
  sendCollection(res, items, paginationFor(query.limit, query.offset, total));
});

escrowsRouter.post('/', validate({ body: createSchema }), async (req, res) => {
  const body = req.validated!.body as CreateEscrowInput;
  const detail = await createEscrow(body, req.auth!.user);
  sendData(res, detail, 201);
});

escrowsRouter.get('/:id', requireEscrowAccess, async (req, res) => {
  const detail = await getEscrowDetail(req.auth!.user.id, req.params.id);
  sendData(res, detail);
});

escrowsRouter.post(
  '/:id/verify-delivery',
  requireEscrowAccess,
  validate({ body: verifySchema }),
  async (req, res) => {
    const body = req.validated!.body as VerifyDeliveryInput;
    const detail = await verifyDelivery(
      req.auth!.user.id,
      req.params.id,
      req.membership!.role,
      req.auth!.user.name,
      body,
    );
    sendData(res, detail);
  },
);

escrowsRouter.post(
  '/:id/release',
  requireEscrowAccess,
  requireEscrowRole('buyer'),
  validate({ body: releaseSchema }),
  async (req, res) => {
    const detail = await releaseFunds(
      req.auth!.user.id,
      req.params.id,
      req.auth!.user.name,
    );
    sendData(res, detail);
  },
);

escrowsRouter.post(
  '/:id/dispute',
  requireEscrowAccess,
  validate({ body: disputeSchema }),
  async (req, res) => {
    const body = req.validated!.body as DisputeInput;
    const detail = await openDispute(
      req.auth!.user.id,
      req.params.id,
      req.auth!.user.name,
      body,
    );
    sendData(res, detail);
  },
);

escrowsRouter.get('/:id/audit', requireEscrowAccess, async (req, res) => {
  const payload = await getAudit(req.auth!.user.id, req.params.id);
  const download = req.query.download === '1';
  if (download) {
    const code = String(payload.transactionCode ?? 'escrow').toLowerCase();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="escrow-audit-${code}.json"`);
  }
  res.json({ data: payload });
});
