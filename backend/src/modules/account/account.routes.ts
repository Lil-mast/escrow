import { Router } from 'express';
import { z } from 'zod';
import { sendData } from '../../lib/http.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  addPayoutMethod,
  deletePayoutMethod,
  getAccount,
  getSecurityActivity,
  listPayoutMethods,
  updateProfile,
} from './account.service.js';

const profileSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    roleTitle: z.string().trim().max(120).optional(),
    avatarUrl: z.string().trim().url().max(500).nullable().optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'At least one field is required',
  });

const payoutSchema = z.object({
  type: z.enum(['bank', 'crypto', 'paypal', 'wise', 'other']),
  label: z.string().trim().min(1).max(120),
  details: z.string().trim().min(1).max(200),
});

const idParamsSchema = z.object({ id: z.string().uuid() });

export const accountRouter = Router();

accountRouter.use(requireAuth);

accountRouter.get('/', async (req, res) => {
  const account = await getAccount(req.auth!.user.id, req.auth!.sessionId);
  sendData(res, account);
});

accountRouter.patch('/', validate({ body: profileSchema }), async (req, res) => {
  const body = req.validated!.body as {
    name?: string;
    roleTitle?: string;
    avatarUrl?: string | null;
  };
  const user = await updateProfile(req.auth!.user.id, body);
  sendData(res, { user });
});

accountRouter.get('/payout-methods', async (req, res) => {
  const payoutMethods = await listPayoutMethods(req.auth!.user.id);
  sendData(res, payoutMethods);
});

accountRouter.post('/payout-methods', validate({ body: payoutSchema }), async (req, res) => {
  const body = req.validated!.body as {
    type: 'bank' | 'crypto' | 'paypal' | 'wise' | 'other';
    label: string;
    details: string;
  };
  const payoutMethod = await addPayoutMethod(req.auth!.user.id, body);
  sendData(res, { payoutMethod }, 201);
});

accountRouter.delete(
  '/payout-methods/:id',
  validate({ params: idParamsSchema }),
  async (req, res) => {
    await deletePayoutMethod(req.auth!.user.id, req.params.id);
    res.status(204).end();
  },
);

accountRouter.get('/security-activity', async (req, res) => {
  const activity = await getSecurityActivity(req.auth!.user.id, req.auth!.sessionId);
  sendData(res, activity);
});
