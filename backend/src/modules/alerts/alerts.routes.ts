import { Router } from 'express';
import { z } from 'zod';
import { sendData } from '../../lib/http.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  listAlerts,
  markAlertRead,
  markAllAlertsRead,
} from './alerts.service.js';

const listQuerySchema = z.object({
  unreadOnly: z.preprocess(
    (value) => (typeof value === 'string' ? value === 'true' || value === '1' : value),
    z.boolean().default(false),
  ),
});

const idParamsSchema = z.object({ id: z.string().uuid() });

export const alertsRouter = Router();

alertsRouter.use(requireAuth);

alertsRouter.get('/', validate({ query: listQuerySchema }), async (req, res) => {
  const query = req.validated!.query as { unreadOnly: boolean };
  const alerts = await listAlerts(req.auth!.user.id, query.unreadOnly);
  sendData(res, alerts);
});

alertsRouter.post('/read-all', async (req, res) => {
  const updated = await markAllAlertsRead(req.auth!.user.id);
  sendData(res, { updated });
});

alertsRouter.post('/:id/read', validate({ params: idParamsSchema }), async (req, res) => {
  await markAlertRead(req.auth!.user.id, req.params.id);
  res.status(204).end();
});
