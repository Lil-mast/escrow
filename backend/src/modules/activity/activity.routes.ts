import { Router } from 'express';
import { z } from 'zod';
import { formatCents, sendCsv, toCsv } from '../../lib/csv.js';
import { paginationFor, sendCollection } from '../../lib/http.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  exportActivityRows,
  listActivity,
  type ActivityFilters,
} from './activity.service.js';

const statusSchema = z.preprocess(
  (value) => (typeof value === 'string' ? value.toLowerCase() : value),
  z.enum(['all', 'locked', 'completed', 'disputed']).default('all'),
);

const booleanSchema = z.preprocess(
  (value) => (typeof value === 'string' ? value === 'true' || value === '1' : value),
  z.boolean(),
);

const listQuerySchema = z.object({
  status: statusSchema,
  q: z.string().trim().max(200).optional(),
  mineOnly: booleanSchema.default(false),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).max(10_000).default(0),
});

const exportQuerySchema = z.object({
  status: statusSchema,
  q: z.string().trim().max(200).optional(),
  mineOnly: booleanSchema.default(false),
});

export const activityRouter = Router();

activityRouter.use(requireAuth);

activityRouter.get('/export.csv', validate({ query: exportQuerySchema }), async (req, res) => {
  const query = req.validated!.query as Pick<ActivityFilters, 'status' | 'q' | 'mineOnly'>;
  const rows = await exportActivityRows(req.auth!.user.id, query);
  const csv = toCsv(
    [
      { header: 'Transaction ID', value: (row) => row.transactionCode },
      { header: 'Title', value: (row) => row.title },
      { header: 'Buyer', value: (row) => row.buyerName },
      { header: 'Creator', value: (row) => row.creatorName },
      { header: 'Amount', value: (row) => formatCents(row.amountCents) },
      { header: 'Fee', value: (row) => `${row.feeBps / 100}%` },
      { header: 'Status', value: (row) => row.status },
      { header: 'Delivery', value: (row) => row.deliveryLabel ?? '' },
    ],
    rows,
  );
  sendCsv(res, 'activity.csv', csv);
});

activityRouter.get('/', validate({ query: listQuerySchema }), async (req, res) => {
  const query = req.validated!.query as ActivityFilters;
  const { items, total } = await listActivity(req.auth!.user.id, query);
  sendCollection(res, items, paginationFor(query.limit, query.offset, total));
});
