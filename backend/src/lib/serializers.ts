export type EscrowStatus = 'locked' | 'completed' | 'disputed';
export type MembershipRole = 'buyer' | 'creator';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  roleTitle: string;
  accountId: string;
  avatarUrl: string | null;
  trustLevel: string;
  createdAt: string;
}

export interface EscrowSummary {
  id: string;
  transactionCode: string;
  title: string;
  detailTitle: string | null;
  buyerName: string;
  creatorName: string;
  amountCents: number;
  currency: string;
  feeBps: number;
  status: EscrowStatus;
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

export interface Milestone {
  id: string;
  position: number;
  title: string;
  subtitle: string | null;
  amountCents: number;
  status: 'pending' | 'submitted' | 'verified' | 'released';
  dueAt: string | null;
  verifiedAt: string | null;
}

export type TimelineTone = 'primary' | 'success' | 'warning' | 'danger' | 'tertiary';

export interface TimelineEvent {
  id: string;
  type: string;
  actorLabel: string;
  description: string;
  tone: TimelineTone;
  createdAt: string;
}

export interface EscrowDetail extends EscrowSummary {
  feeCents: number;
  notes: string | null;
  membership: { role: MembershipRole };
  milestones: Milestone[];
  timeline: TimelineEvent[];
}

export function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function toIsoOrNull(value: Date | string | null): string | null {
  return value === null ? null : toIso(value);
}

export function mapUserRow(row: Record<string, any>): PublicUser {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    roleTitle: row.role_title,
    accountId: row.account_id,
    avatarUrl: row.avatar_url ?? null,
    trustLevel: row.trust_level,
    createdAt: toIso(row.created_at),
  };
}

export function mapEscrowSummary(row: Record<string, any>): EscrowSummary {
  return {
    id: row.id,
    transactionCode: row.transaction_code,
    title: row.title,
    detailTitle: row.detail_title ?? null,
    buyerName: row.buyer_name,
    creatorName: row.creator_name,
    amountCents: Number(row.amount_cents),
    currency: row.currency,
    feeBps: Number(row.fee_bps),
    status: row.status,
    subStatusLabel: row.sub_status_label,
    progressPercent: Number(row.progress_percent),
    milestonesCount: Number(row.milestones_count),
    depositType: row.deposit_type,
    inspectionWindowDays: Number(row.inspection_window_days),
    settlementRail: row.settlement_rail,
    deliveryLabel: row.delivery_label ?? null,
    heroImageUrl: row.hero_image_url ?? null,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

export function mapMilestoneRow(row: Record<string, any>): Milestone {
  return {
    id: row.id,
    position: Number(row.position),
    title: row.title,
    subtitle: row.subtitle ?? null,
    amountCents: Number(row.amount_cents),
    status: row.status,
    dueAt: toIsoOrNull(row.due_at),
    verifiedAt: toIsoOrNull(row.verified_at),
  };
}

export function mapTimelineRow(row: Record<string, any>): TimelineEvent {
  return {
    id: row.id,
    type: row.type,
    actorLabel: row.actor_label,
    description: row.description,
    tone: row.tone,
    createdAt: toIso(row.created_at),
  };
}

export function feeCents(amountCents: number, feeBps: number): number {
  return Math.round((amountCents * feeBps) / 10_000);
}
