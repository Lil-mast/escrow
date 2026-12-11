import { Router } from 'express';
import { sendData } from '../../lib/http.js';
import { requireAuth } from '../../middleware/auth.js';
import { authProxy } from '../../middleware/auth-proxy.js';
import { authLimiter } from '../../middleware/rate-limit.js';

export const authRouter = Router();

authRouter.use(authLimiter);

/**
 * Returns the local profile for the authenticated Neon Auth identity.
 * Sign-up, sign-in, OTP verification, password reset, and sign-out are proxied
 * to Managed Better Auth below.
 */
authRouter.get('/me', requireAuth, (req, res) => {
  sendData(res, {
    user: req.auth!.user,
    session: { expiresAt: req.auth!.expiresAt },
  });
});

authRouter.use(authProxy);
