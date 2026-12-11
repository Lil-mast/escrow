import type {
  AccountDto,
  AlertDto,
  EscrowDetailDto,
  EscrowSummaryDto,
  MembershipRole,
  PayoutMethodDto,
  PublicUserDto,
  SecurityActivityDto,
} from './api';
import type {
  ActivityLogItem,
  AlertItem,
  Counterparty,
  EscrowStatus,
  EscrowVault,
  PayoutMethod,
  ScreenId,
  UserProfile,
} from '../types';
import { IMAGES } from '../data/seedData';

const SCREENS: ScreenId[] = [
  'landing',
  'escrows',
  'overview',
  'escrow-details',
  'fund-deposit',
  'activity',
  'account',
  'sign-in',
];

function normaliseScreen(value: string | null): ScreenId | undefined {
  if (!value) return undefined;
  if (value === 'vaults') return 'escrows';
  return SCREENS.includes(value as ScreenId) ? (value as ScreenId) : undefined;
}

export function initialsFrom(value: string): string {
  const letters = value
    .split(/\s+/)
    .map((part) => part[0])
    .filter((char): char is string => Boolean(char && /[a-z0-9]/i.test(char)))
    .join('')
    .toUpperCase();
  return letters.slice(0, 2) || 'TV';
}

function avatarDataUri(name: string): string {
  const initials = initialsFrom(name);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="48" fill="#E7E2D8"/><text x="48" y="49" text-anchor="middle" dominant-baseline="middle" font-family="Figtree, Helvetica, sans-serif" font-size="34" font-weight="600" fill="#4A4036">${initials}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function formatRelativeTime(iso: string): string {
  const timestamp = new Date(iso).getTime();
  if (Number.isNaN(timestamp)) return '';

  const diffMs = Date.now() - timestamp;
  if (diffMs < 60_000) return 'Just now';

  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;

  return new Date(timestamp).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function mapStatus(status: EscrowSummaryDto['status']): EscrowStatus {
  if (status === 'completed') return 'Completed';
  if (status === 'disputed') return 'Disputed';
  return 'Locked';
}

function inferRole(summary: EscrowSummaryDto, currentUserName: string): MembershipRole {
  return summary.buyerName === currentUserName ? 'buyer' : 'creator';
}

export function mapEscrow(
  summary: EscrowSummaryDto,
  currentUserName: string,
  detail?: EscrowDetailDto,
): EscrowVault {
  const feePercent = summary.feeBps / 100;
  const role = detail?.membership.role ?? inferRole(summary, currentUserName);
  const heroImage = summary.heroImageUrl ?? IMAGES.brandIdentityHero;

  return {
    id: summary.id,
    transactionCode: summary.transactionCode,
    title: summary.title,
    detailTitle: summary.detailTitle ?? undefined,
    initials: initialsFrom(summary.title),
    thumbnail: heroImage,
    heroImage,
    buyer: summary.buyerName,
    creator: summary.creatorName,
    amount: summary.amountCents / 100,
    feePercent,
    deliveryLabel: summary.deliveryLabel ?? `${feePercent}% fee included`,
    status: mapStatus(summary.status),
    subStatusLabel: summary.subStatusLabel,
    progressPercent: summary.progressPercent,
    milestonesCount: summary.milestonesCount,
    depositType: summary.depositType,
    inspectionWindow: `${summary.inspectionWindowDays} Days`,
    settlementRail: summary.settlementRail,
    notes: detail?.notes ?? undefined,
    showInActivity: true,
    activityTitle: summary.title,
    activityBuyer: summary.buyerName,
    activityAmount: summary.amountCents / 100,
    activityDelivery: `${feePercent}% fee · ${summary.inspectionWindowDays} day window`,
    activityThumb: heroImage,
    role,
    timeline: detail
      ? detail.timeline.map((event) => ({
          id: event.id,
          actor: event.actorLabel,
          description: event.description,
          timestamp: formatRelativeTime(event.createdAt),
          tone: event.tone,
        }))
      : [],
  };
}

export function mapUserProfile(user: PublicUserDto, account?: AccountDto): UserProfile {
  const stats = account?.stats;
  return {
    name: user.name,
    email: user.email,
    roleTitle: user.roleTitle,
    accountId: user.accountId,
    avatar: user.avatarUrl ?? avatarDataUri(user.name),
    defaultCurrency: 'KES · Kenyan Shilling',
    feeModel: '1% added to sale price',
    twoFactor: 'Email verification code',
    trustLevel: user.trustLevel,
    vaultRef: user.accountId,
    disputeRate: `${stats?.disputeRate ?? 0}%`,
    avgRelease: `${stats?.avgReleaseDays ?? 0} days`,
    rating: `${stats?.rating ?? 0}%`,
  };
}

export function mapPayoutMethod(method: PayoutMethodDto): PayoutMethod {
  const icons: Record<PayoutMethodDto['type'], string> = {
    bank: 'account_balance',
    crypto: 'currency_bitcoin',
    paypal: 'payments',
    wise: 'public',
    other: 'savings',
  };

  return {
    id: method.id,
    name: method.label,
    badgeLabel: 'Connected',
    badgeTone: 'soft',
    details: method.details,
    statusLabel: method.status,
    statusTone: 'soft',
    iconName: icons[method.type],
  };
}

export function mapCounterparty(
  counterparty: AccountDto['counterparties'][number],
): Counterparty {
  return {
    id: counterparty.id,
    initials: initialsFrom(counterparty.name),
    name: counterparty.name,
    badgeLabel: 'Verified',
    badgeTone: 'success',
    details: `${counterparty.accountId} · ${counterparty.escrowCount} shared escrows · ${counterparty.trustLevel}`,
    statusLabel: 'Verified',
  };
}

export function mapAlert(alert: AlertDto): AlertItem {
  return {
    id: alert.id,
    title: alert.title,
    description: alert.description,
    time: formatRelativeTime(alert.createdAt),
    unread: alert.readAt === null,
    targetScreen: normaliseScreen(alert.targetScreen),
    escrowId: alert.escrowId ?? undefined,
  };
}

export function mapSecurityActivity(item: SecurityActivityDto): ActivityLogItem {
  const detail = item.detail.length > 64 ? `${item.detail.slice(0, 61)}...` : item.detail;
  return {
    id: item.id,
    message: `${item.label} · ${detail}${item.ip ? ` · ${item.ip}` : ''}`,
    timestamp: formatRelativeTime(item.createdAt),
  };
}
