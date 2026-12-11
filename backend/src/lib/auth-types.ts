import type { EscrowStatus, MembershipRole, PublicUser } from './serializers.js';

export interface AuthContext {
  user: PublicUser;
  sessionId: string;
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
