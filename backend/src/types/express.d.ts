import type { Logger } from 'pino';
import type { AuthContext, EscrowAccess, EscrowMembership } from '../lib/auth-types.js';

declare global {
  namespace Express {
    interface Request {
      id: string;
      log?: Logger;
      auth?: AuthContext;
      escrow?: EscrowAccess;
      membership?: EscrowMembership;
      validated?: {
        body?: unknown;
        query?: unknown;
        params?: unknown;
      };
    }
  }
}

export {};
