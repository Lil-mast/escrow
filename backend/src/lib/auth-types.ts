import type { EscrowStatus, MembershipRole, PublicUser } from './serializers.js';

export interface AuthContext {
  user: PublicUser;
  /** Neon Auth owns sessions; the API does not keep a local session id. */
  sessionId: string | null;
  expiresAt: string;
}

export interface EscrowAccess {
  id: string;
  transactionCode: string;
  status: EscrowStatus;
  buyerId: string | null;
  creatorId: string;
}

export interface EscrowMembership {
  role: MembershipRole;
}
