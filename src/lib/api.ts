import { AuthError, clearJwtCache, getJwt } from './auth';

export interface PublicUserDto {
  id: string;
  email: string;
  name: string;
  roleTitle: string;
  accountId: string;
  avatarUrl: string | null;
  trustLevel: string;
  createdAt: string;
}

export type MembershipRole = 'buyer' | 'creator';

export interface EscrowSummaryDto {
  id: string;
  transactionCode: string;
  title: string;
  detailTitle: string | null;
  buyerName: string;
  creatorName: string;
  amountCents: number;
  currency: string;
  feeBps: number;
  status: 'locked' | 'completed' | 'disputed';
  subStatusLabel: string;
  progressPercent: number;
  milestonesCount: number;
  depositType: string;
  inspectionWindowDays: number;
  settlementRail: string;
  deliveryLabel: string | null;
  heroImageUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MilestoneDto {
  id: string;
  position: number;
  title: string;
  subtitle: string | null;
  amountCents: number;
  status: 'pending' | 'submitted' | 'verified' | 'released';
  dueAt: string | null;
  verifiedAt: string | null;
}

export interface TimelineEventDto {
  id: string;
  type: string;
  actorLabel: string;
  description: string;
  tone: 'primary' | 'success' | 'warning' | 'danger' | 'tertiary';
  createdAt: string;
}

export interface EscrowDetailDto extends EscrowSummaryDto {
  feeCents: number;
  notes: string | null;
  membership: { role: MembershipRole };
  milestones: MilestoneDto[];
  timeline: TimelineEventDto[];
}

export interface OverviewDto {
  activeVaults: number;
  activeTotalCents: number;
  completedVaults: number;
  settledTotalCents: number;
  monthly: Array<{ month: string; settledCents: number; lockedCents: number }>;
  recentActivity: Array<{
    id: string;
    message: string;
    createdAt: string;
    escrowId: string | null;
  }>;
  recentCompleted: EscrowSummaryDto[];
}

export interface PayoutMethodDto {
  id: string;
  type: 'bank' | 'crypto' | 'paypal' | 'wise' | 'other';
  label: string;
  details: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface SecurityActivityDto {
  id: string;
  label: string;
  detail: string;
  ip: string | null;
  createdAt: string;
  lastUsedAt: string;
  current: boolean;
}

export interface AccountDto {
  user: PublicUserDto;
  stats: {
    activeVaults: number;
    activeTotalCents: number;
    completedVaults: number;
    settledTotalCents: number;
    disputeRate: number;
    avgReleaseDays: number;
    rating: number;
  };
  payoutMethods: PayoutMethodDto[];
  counterparties: Array<{
    id: string;
    name: string;
    accountId: string;
    avatarUrl: string | null;
    trustLevel: string;
    escrowCount: number;
  }>;
  securityActivity: SecurityActivityDto[];
}

export interface AlertDto {
  id: string;
  title: string;
  description: string;
  targetScreen: string | null;
  escrowId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface CreateEscrowInput {
  title?: string;
  buyerName: string;
  buyerEmail?: string;
  creatorEmail?: string;
  fundingSource?: string;
  deliveryWindowDays: 7 | 14 | 30;
  notes?: string;
  items: Array<{ title: string; subtitle?: string; amountCents: number }>;
}

interface ApiErrorBody {
  error?: { code?: string; message?: string };
  message?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function authorizedFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const send = async (token: string) =>
    fetch(path, {
      ...init,
      credentials: 'include',
      headers: {
        accept: 'application/json',
        authorization: `Bearer ${token}`,
        ...(init.body ? { 'content-type': 'application/json' } : {}),
        ...init.headers,
      },
    });

  let token = await getJwt();
  let response = await send(token);

  if (response.status === 401) {
    clearJwtCache();
    token = await getJwt(true);
    response = await send(token);
  }

  return response;
}

async function parse<T>(response: Response): Promise<T> {
  const text = await response.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }

  if (!response.ok) {
    const errorBody = (body ?? {}) as ApiErrorBody;
    throw new ApiError(
      response.status,
      errorBody.error?.code ?? 'REQUEST_FAILED',
      errorBody.error?.message ?? errorBody.message ?? 'Request failed.',
    );
  }

  return body as T;
}

async function getData<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await authorizedFetch(path, init);
  const body = await parse<{ data: T }>(response);
  return body.data;
}

export const api = {
  getOverview(): Promise<OverviewDto> {
    return getData<OverviewDto>('/api/overview');
  },

  listEscrows(): Promise<EscrowSummaryDto[]> {
    return getData<EscrowSummaryDto[]>('/api/escrows?limit=100');
  },

  getEscrow(id: string): Promise<EscrowDetailDto> {
    return getData<EscrowDetailDto>(`/api/escrows/${id}`);
  },

  createEscrow(input: CreateEscrowInput): Promise<EscrowDetailDto> {
    return getData<EscrowDetailDto>('/api/escrows', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  verifyDelivery(id: string, note?: string): Promise<EscrowDetailDto> {
    return getData<EscrowDetailDto>(`/api/escrows/${id}/verify-delivery`, {
      method: 'POST',
      body: JSON.stringify(note ? { note } : {}),
    });
  },

  releaseFunds(id: string): Promise<EscrowDetailDto> {
    return getData<EscrowDetailDto>(`/api/escrows/${id}/release`, {
      method: 'POST',
      body: JSON.stringify({ confirmation: 'RELEASE' }),
    });
  },

  openDispute(id: string, reason: string): Promise<EscrowDetailDto> {
    return getData<EscrowDetailDto>(`/api/escrows/${id}/dispute`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  getAccount(): Promise<AccountDto> {
    return getData<AccountDto>('/api/account');
  },

  updateProfile(input: { name?: string; roleTitle?: string }): Promise<{ user: PublicUserDto }> {
    return getData<{ user: PublicUserDto }>('/api/account', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  addPayoutMethod(input: {
    type: PayoutMethodDto['type'];
    label: string;
    details: string;
  }): Promise<{ payoutMethod: PayoutMethodDto }> {
    return getData<{ payoutMethod: PayoutMethodDto }>('/api/account/payout-methods', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  listAlerts(): Promise<AlertDto[]> {
    return getData<AlertDto[]>('/api/alerts');
  },

  markAllAlertsRead(): Promise<{ updated: number }> {
    return getData<{ updated: number }>('/api/alerts/read-all', { method: 'POST' });
  },
};

export function isSessionExpired(error: unknown): boolean {
  return (
    (error instanceof ApiError && error.status === 401) ||
    (error instanceof AuthError && error.status === 401)
  );
}
