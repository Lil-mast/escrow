export type ScreenId =
  | 'landing'
  | 'escrows'
  | 'overview'
  | 'escrow-details'
  | 'fund-deposit'
  | 'activity'
  | 'account'
  | 'sign-in'
  | 'reset-password';

export type EscrowStatus = 'Locked' | 'Completed' | 'Disputed';

export interface TimelineEvent {
  id: string;
  actor: string;
  description: string;
  timestamp: string;
  tone: 'primary' | 'success' | 'warning' | 'danger' | 'tertiary';
}

export interface EscrowVault {
  id: string;
  transactionCode: string;
  title: string;
  detailTitle?: string;
  initials?: string;
  thumbnail?: string;
  heroImage?: string;
  iconName?: string;
  buyer: string;
  creator: string;
  amount: number;
  feePercent: number;
  deliveryLabel: string;
  role?: 'buyer' | 'creator';
  status: EscrowStatus;
  subStatusLabel: string;
  progressPercent: number;
  milestonesCount: number;
  depositType: string;
  inspectionWindow: string;
  settlementRail: string;
  notes?: string;
  showInActivity?: boolean;
  activityTitle?: string;
  activityBuyer?: string;
  activityAmount?: number;
  activityDelivery?: string;
  activityThumb?: string;
  timeline: TimelineEvent[];
}

export interface PayoutMethod {
  id: string;
  name: string;
  badgeLabel: string;
  badgeTone: 'soft' | 'success' | 'outline';
  details: string;
  statusLabel: string;
  statusTone: 'success' | 'soft';
  iconName: string;
}

export interface Counterparty {
  id: string;
  initials: string;
  name: string;
  badgeLabel: string;
  badgeTone: 'success' | 'soft';
  details: string;
  statusLabel: string;
}

export interface ActivityLogItem {
  id: string;
  message: string;
  timestamp: string;
  escrowId?: string;
}

export interface UserProfile {
  name: string;
  email: string;
  roleTitle: string;
  accountId: string;
  avatar: string;
  defaultCurrency: string;
  feeModel: string;
  twoFactor: string;
  trustLevel: string;
  vaultRef: string;
  disputeRate: string;
  avgRelease: string;
  rating: string;
}

export interface DepositDraft {
  buyerName: string;
  creatorEmail: string;
  fundingSource: string;
  deliveryWindow: string;
  notes: string;
  agreedToTerms: boolean;
  items: Array<{
    id: string;
    title: string;
    subtitle: string;
    amount: number;
  }>;
}

export interface AlertItem {
  id: string;
  title: string;
  description: string;
  time: string;
  unread: boolean;
  targetScreen?: ScreenId;
  escrowId?: string;
}
