import { Router } from 'express';
import { sendData } from '../../lib/http.js';
import { requireAuth } from '../../middleware/auth.js';
import { getOverview } from './overview.service.js';

export const overviewRouter = Router();

overviewRouter.get('/', requireAuth, async (req, res) => {
  const overview = await getOverview(req.auth!.user.id);
  sendData(res, overview);
});
