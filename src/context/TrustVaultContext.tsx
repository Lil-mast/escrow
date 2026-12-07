import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  ActivityLogItem,
  AlertItem,
  Counterparty,
  DepositDraft,
  EscrowVault,
  PayoutMethod,
  ScreenId,
  UserProfile,
} from '../types';
import {
  IMAGES,
  INITIAL_ALERTS,
  INITIAL_COUNTERPARTIES,
  INITIAL_DEPOSIT_DRAFT,
  INITIAL_ESCROWS,
  INITIAL_OVERVIEW_ACTIVITY,
  INITIAL_PAYOUT_METHODS,
  INITIAL_SECURITY_ACTIVITY,
  INITIAL_USER,
} from '../data/seedData';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'warning';
}

interface TrustVaultContextValue {
  activeScreen: ScreenId;
  selectedEscrowId: string;
  isAuthenticated: boolean;
  user: UserProfile;
  escrows: EscrowVault[];
  payoutMethods: PayoutMethod[];
  counterparties: Counterparty[];
  overviewActivity: ActivityLogItem[];
  securityActivity: ActivityLogItem[];
  depositDraft: DepositDraft;
  alerts: AlertItem[];
  toast: ToastState | null;
  navigate: (screen: ScreenId, escrowId?: string) => void;
  signIn: (email: string) => void;
  signOut: () => void;
  verifyDelivery: (escrowId: string) => void;
  releaseFunds: (escrowId: string) => void;
  raiseDispute: (escrowId: string, reason: string) => void;
  saveDepositDraft: (draft: DepositDraft) => void;
  createDepositEscrow: (draft: DepositDraft) => void;
  updateUserProfile: (updates: Partial<UserProfile>) => void;
  addPayoutMethod: (method: Omit<PayoutMethod, 'id'>) => void;
  markAllAlertsRead: () => void;
  showToast: (message: string, tone?: 'success' | 'info' | 'warning') => void;
  dismissToast: () => void;
}

const TrustVaultContext = createContext<TrustVaultContextValue | null>(null);

const STORAGE_KEY = 'trustvault_app_state_v1';

interface PersistedState {
  activeScreen: ScreenId;
  selectedEscrowId: string;
  isAuthenticated: boolean;
  user: UserProfile;
  escrows: EscrowVault[];
  payoutMethods: PayoutMethod[];
  counterparties: Counterparty[];
  overviewActivity: ActivityLogItem[];
  securityActivity: ActivityLogItem[];
  depositDraft: DepositDraft;
  alerts: AlertItem[];
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed && Array.isArray(parsed.escrows) && parsed.user) {
        return {
          activeScreen: parsed.activeScreen || 'escrows',
          selectedEscrowId: parsed.selectedEscrowId || 'tv-8842',
          isAuthenticated: parsed.isAuthenticated ?? true,
          user: parsed.user,
          escrows: parsed.escrows,
          payoutMethods: parsed.payoutMethods || INITIAL_PAYOUT_METHODS,
          counterparties: parsed.counterparties || INITIAL_COUNTERPARTIES,
          overviewActivity: parsed.overviewActivity || INITIAL_OVERVIEW_ACTIVITY,
          securityActivity: parsed.securityActivity || INITIAL_SECURITY_ACTIVITY,
          depositDraft: parsed.depositDraft || INITIAL_DEPOSIT_DRAFT,
          alerts: parsed.alerts || INITIAL_ALERTS,
        };
      }
    }
  } catch {
    // Fallback to initial seed state if storage is unavailable
  }

  return {
    activeScreen: 'escrows',
    selectedEscrowId: 'tv-8842',
    isAuthenticated: true,
    user: INITIAL_USER,
    escrows: INITIAL_ESCROWS,
    payoutMethods: INITIAL_PAYOUT_METHODS,
    counterparties: INITIAL_COUNTERPARTIES,
    overviewActivity: INITIAL_OVERVIEW_ACTIVITY,
    securityActivity: INITIAL_SECURITY_ACTIVITY,
    depositDraft: INITIAL_DEPOSIT_DRAFT,
    alerts: INITIAL_ALERTS,
  };
}

export function TrustVaultProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (message: string, tone: 'success' | 'info' | 'warning' = 'success') => {
    setToast({ id: Date.now(), message, tone });
  };

  const dismissToast = () => setToast(null);

  const navigate = (screen: ScreenId, escrowId?: string) => {
    setState((prev) => ({
      ...prev,
      activeScreen: screen,
      selectedEscrowId: escrowId ?? prev.selectedEscrowId,
    }));
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const signIn = (email: string) => {
    setState((prev) => ({
      ...prev,
      isAuthenticated: true,
      activeScreen: 'escrows',
      user: {
        ...prev.user,
        email: email.trim() || prev.user.email,
      },
    }));
    showToast('Signed in to TrustVault', 'success');
  };

  const signOut = () => {
    setState((prev) => ({
      ...prev,
      isAuthenticated: false,
      activeScreen: 'sign-in',
    }));
  };

  const verifyDelivery = (escrowId: string) => {
    setState((prev) => {
      const target = prev.escrows.find((e) => e.id === escrowId);
      if (!target) return prev;
      const nextProgress = Math.min(100, target.progressPercent + 15);
      const updatedEscrows = prev.escrows.map((e) =>
        e.id === escrowId
          ? {
              ...e,
              progressPercent: nextProgress,
              timeline: [
                {
                  id: `evt-${Date.now()}`,
                  actor: `${prev.user.name} verified`,
                  description: 'Mutual delivery milestone inspection confirmed',
                  timestamp: 'Just now',
                  tone: 'success' as const,
                },
                ...e.timeline,
              ],
            }
          : e
      );
      return {
        ...prev,
        escrows: updatedEscrows,
        overviewActivity: [
          {
            id: `act-${Date.now()}`,
            message: `${prev.user.name} verified delivery milestone for ${target.title}`,
            timestamp: 'Just now',
            escrowId,
          },
          ...prev.overviewActivity,
        ],
      };
    });
    showToast('Delivery verification recorded in audit trail', 'success');
  };

  const releaseFunds = (escrowId: string) => {
    setState((prev) => {
      const target = prev.escrows.find((e) => e.id === escrowId);
      if (!target) return prev;
      const updatedEscrows = prev.escrows.map((e) =>
        e.id === escrowId
          ? {
              ...e,
              status: 'Completed' as const,
              subStatusLabel: 'Settled',
              progressPercent: 100,
              deliveryLabel: 'Released Just now',
              timeline: [
                {
                  id: `rel-${Date.now()}`,
                  actor: 'TrustVault released',
                  description: `Ksh ${e.amount.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })} settled to ${e.settlementRail}`,
                  timestamp: 'Just now',
                  tone: 'success' as const,
                },
                ...e.timeline,
              ],
            }
          : e
      );
      return {
        ...prev,
        escrows: updatedEscrows,
        overviewActivity: [
          {
            id: `act-${Date.now()}`,
            message: `TrustVault released Ksh ${target.amount.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })} for ${target.title}`,
            timestamp: 'Just now',
            escrowId,
          },
          ...prev.overviewActivity,
        ],
      };
    });
    showToast('Funds released and cryptographic settlement finalized', 'success');
  };

  const raiseDispute = (escrowId: string, reason: string) => {
    setState((prev) => {
      const target = prev.escrows.find((e) => e.id === escrowId);
      if (!target) return prev;
      const updatedEscrows = prev.escrows.map((e) =>
        e.id === escrowId
          ? {
              ...e,
              status: 'Disputed' as const,
              subStatusLabel: 'Under Review',
              timeline: [
                {
                  id: `disp-${Date.now()}`,
                  actor: `${prev.user.name} raised dispute`,
                  description: reason || 'Escrow placed under neutral arbitration hold',
                  timestamp: 'Just now',
                  tone: 'danger' as const,
                },
                ...e.timeline,
              ],
            }
          : e
      );
      return {
        ...prev,
        escrows: updatedEscrows,
        overviewActivity: [
          {
            id: `act-${Date.now()}`,
            message: `Dispute opened for ${target.title} (${target.transactionCode})`,
            timestamp: 'Just now',
            escrowId,
          },
          ...prev.overviewActivity,
        ],
      };
    });
    showToast('Dispute filed — escrow funds remain frozen in vault', 'warning');
  };

  const saveDepositDraft = (draft: DepositDraft) => {
    setState((prev) => ({ ...prev, depositDraft: draft }));
    showToast('Deposit draft saved locally', 'info');
  };

  const createDepositEscrow = (draft: DepositDraft) => {
    const subtotal = draft.items.reduce((sum, item) => sum + item.amount, 0);
    const codeNumber = Math.floor(8850 + Math.random() * 140);
    const newId = `tv-${codeNumber}`;
    const newCode = `TV-${codeNumber}`;
    const mainTitle = draft.items[0]?.title || 'Encrypted Escrow Deposit';
    const initials = mainTitle
      .split(' ')
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('');

    const newEscrow: EscrowVault = {
      id: newId,
      transactionCode: newCode,
      title: mainTitle,
      detailTitle: mainTitle,
      initials: initials || 'TV',
      heroImage: IMAGES.brandIdentityHero,
      buyer: draft.buyerName || 'Julian Vance',
      creator: draft.creatorId || 'creator_apex_studios',
      amount: subtotal,
      feePercent: 1,
      deliveryLabel: `1% fee included · ${draft.deliveryWindow} window`,
      status: 'Locked',
      subStatusLabel: 'Funded',
      progressPercent: 35,
      milestonesCount: Math.max(1, draft.items.length),
      depositType: 'Encrypted Ksh Escrow',
      inspectionWindow: draft.deliveryWindow,
      settlementRail: draft.fundingSource.includes('4821')
        ? 'Chase Bank Checking ••4821'
        : draft.fundingSource.includes('USDC')
          ? 'Coinbase USDC Vault'
          : 'Verified Banking Partner',
      notes: draft.notes,
      showInActivity: true,
      activityTitle: mainTitle,
      activityBuyer: draft.buyerName,
      activityAmount: subtotal,
      activityDelivery: `1% fee · ${draft.deliveryWindow} window`,
      activityThumb: IMAGES.brandIdentityHero,
      timeline: [
        {
          id: `new-1-${Date.now()}`,
          actor: 'TrustVault locked',
          description: `Ksh ${subtotal.toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })} in encrypted deposit`,
          timestamp: 'Just now',
          tone: 'success',
        },
        {
          id: `new-2-${Date.now()}`,
          actor: `${draft.buyerName} accepted`,
          description: 'Escrow Terms & 1% Fee',
          timestamp: 'Just now',
          tone: 'tertiary',
        },
      ],
    };

    setState((prev) => ({
      ...prev,
      escrows: [newEscrow, ...prev.escrows],
      depositDraft: draft,
      selectedEscrowId: newId,
      activeScreen: 'escrows',
      overviewActivity: [
        {
          id: `act-${Date.now()}`,
          message: `${draft.buyerName} locked Ksh ${subtotal.toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })} for ${mainTitle}`,
          timestamp: 'Just now',
          escrowId: newId,
        },
        ...prev.overviewActivity,
      ],
    }));

    showToast(`Ksh ${subtotal.toLocaleString()} locked in vault ${newCode}`, 'success');
  };

  const updateUserProfile = (updates: Partial<UserProfile>) => {
    setState((prev) => ({
      ...prev,
      user: { ...prev.user, ...updates },
      securityActivity: [
        {
          id: `sec-${Date.now()}`,
          message: `${updates.name || prev.user.name} updated verified profile details`,
          timestamp: 'Just now',
        },
        ...prev.securityActivity,
      ],
    }));
    showToast('Profile settings updated', 'success');
  };

  const addPayoutMethod = (method: Omit<PayoutMethod, 'id'>) => {
    setState((prev) => ({
      ...prev,
      payoutMethods: [
        ...prev.payoutMethods,
        {
          ...method,
          id: `pm-${Date.now()}`,
        },
      ],
      securityActivity: [
        {
          id: `sec-${Date.now()}`,
          message: `${prev.user.name} connected payout method ${method.name}`,
          timestamp: 'Just now',
        },
        ...prev.securityActivity,
      ],
    }));
    showToast(`Added ${method.name} to payout methods`, 'success');
  };

  const markAllAlertsRead = () => {
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => ({ ...a, unread: false })),
    }));
  };

  const value = useMemo<TrustVaultContextValue>(
    () => ({
      activeScreen: state.activeScreen,
      selectedEscrowId: state.selectedEscrowId,
      isAuthenticated: state.isAuthenticated,
      user: state.user,
      escrows: state.escrows,
      payoutMethods: state.payoutMethods,
      counterparties: state.counterparties,
      overviewActivity: state.overviewActivity,
      securityActivity: state.securityActivity,
      depositDraft: state.depositDraft,
      alerts: state.alerts,
      toast,
      navigate,
      signIn,
      signOut,
      verifyDelivery,
      releaseFunds,
      raiseDispute,
      saveDepositDraft,
      createDepositEscrow,
      updateUserProfile,
      addPayoutMethod,
      markAllAlertsRead,
      showToast,
      dismissToast,
    }),
    [state, toast]
  );

  return <TrustVaultContext.Provider value={value}>{children}</TrustVaultContext.Provider>;
}

export function useTrustVault(): TrustVaultContextValue {
  const ctx = useContext(TrustVaultContext);
  if (!ctx) {
    throw new Error('useTrustVault must be used within TrustVaultProvider');
  }
  return ctx;
}
