import { Router } from 'express';
import { z } from 'zod';
import { sendData } from '../../lib/http.js';
import { clearSessionCookie, setSessionCookie } from '../../lib/session.js';
import { requireAuth } from '../../middleware/auth.js';
import { authLimiter } from '../../middleware/rate-limit.js';
import { validate } from '../../middleware/validate.js';
import {
  login,
  logout,
  register,
  type AuthInput,
  type RegisterInput,
} from './auth.service.js';

const registerSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(10).max(128),
  name: z.string().trim().min(1).max(120),
});

const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128),
});

export const authRouter = Router();

authRouter.post(
  '/register',
  authLimiter,
  validate({ body: registerSchema }),
  async (req, res) => {
    const body = req.validated!.body as RegisterInput;
    const result = await register(body, {
      userAgent: req.get('user-agent') ?? undefined,
      ip: req.ip,
    });
    setSessionCookie(res, result.token, result.expiresAt);
    sendData(res, { user: result.user }, 201);
  },
);

authRouter.post(
  '/login',
  authLimiter,
  validate({ body: loginSchema }),
  async (req, res) => {
    const body = req.validated!.body as AuthInput;
    const result = await login(body, {
      userAgent: req.get('user-agent') ?? undefined,
      ip: req.ip,
    });
    setSessionCookie(res, result.token, result.expiresAt);
    sendData(res, { user: result.user });
  },
);

authRouter.post('/logout', requireAuth, async (req, res) => {
  await logout(req.auth!.sessionId);
  clearSessionCookie(res);
  res.status(204).end();
});

authRouter.get('/me', requireAuth, (req, res) => {
  sendData(res, {
    user: req.auth!.user,
    session: { expiresAt: req.auth!.expiresAt },
  });
});
