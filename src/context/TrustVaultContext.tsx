import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ActivityLogItem,
  AlertItem,
  Counterparty,
  DepositDraft,
  EscrowVault,
  PayoutMethod,
  ScreenId,
  UserProfile,
} from '../types';
import * as auth from '../lib/auth';
import { api, isSessionExpired, type EscrowDetailDto, type PayoutMethodDto } from '../lib/api';
import {
  mapAlert,
  mapCounterparty,
  mapEscrow,
  mapPayoutMethod,
  mapSecurityActivity,
  mapUserProfile,
  formatRelativeTime,
} from '../lib/mappers';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'warning';
}

type AuthState = 'restoring' | 'anonymous' | 'authenticated';

interface TrustVaultContextValue {
  activeScreen: ScreenId;
  selectedEscrowId: string;
  isAuthenticated: boolean;
  isRestoring: boolean;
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
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  verifyEmail: (email: string, otp: string) => Promise<'authenticated' | 'verified'>;
  resendVerification: (email: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  resetPassword: (token: string, newPassword: string) => Promise<void>;
  signOut: () => Promise<void>;
  verifyDelivery: (escrowId: string) => Promise<void>;
  releaseFunds: (escrowId: string) => Promise<void>;
  raiseDispute: (escrowId: string, reason: string) => Promise<void>;
  saveDepositDraft: (draft: DepositDraft) => void;
  createDepositEscrow: (draft: DepositDraft) => Promise<void>;
  updateUserProfile: (updates: Partial<UserProfile>) => Promise<void>;
  addPayoutMethod: (method: Omit<PayoutMethod, 'id'>) => Promise<void>;
  markAllAlertsRead: () => Promise<void>;
  showToast: (message: string, tone?: 'success' | 'info' | 'warning') => void;
  dismissToast: () => void;
}

const TrustVaultContext = createContext<TrustVaultContextValue | null>(null);

const DRAFT_KEY = 'escrow_deposit_draft_v2';

const EMPTY_USER: UserProfile = {
  name: '',
  email: '',
  roleTitle: '',
  accountId: '',
  avatar: '',
  defaultCurrency: 'KES · Kenyan Shilling',
  feeModel: '1% added to sale price',
  twoFactor: 'Email verification code',
  trustLevel: '',
  vaultRef: '',
  disputeRate: '0%',
  avgRelease: '0 days',
  rating: '0%',
};

interface WorkspaceState {
  activeScreen: ScreenId;
  selectedEscrowId: string;
  user: UserProfile;
  escrows: EscrowVault[];
  payoutMethods: PayoutMethod[];
  counterparties: Counterparty[];
  overviewActivity: ActivityLogItem[];
  securityActivity: ActivityLogItem[];
  depositDraft: DepositDraft;
  alerts: AlertItem[];
}

function initialScreen(): ScreenId {
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/reset-password')) {
    return 'reset-password';
  }
  return 'landing';
}

function defaultDraft(): DepositDraft {
  return {
    buyerName: '',
    creatorEmail: 'amara@lagosforge.co',
    fundingSource: 'Verified Banking Partner · Ksh settled',
    deliveryWindow: '14 Days',
    notes: '',
    agreedToTerms: false,
    items: [
      {
        id: 'item-1',
        title: 'Custom Brand Identity Package',
        subtitle: '1 unit · Vector source files included',
        amount: 3500,
      },
      {
        id: 'item-2',
        title: 'Animated Social Media Kit',
        subtitle: '1 unit · 10 motion templates',
        amount: 1000,
      },
    ],
  };
}

function loadDraft(): DepositDraft {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return defaultDraft();
    const parsed = JSON.parse(raw) as Partial<DepositDraft>;
    if (!parsed || !Array.isArray(parsed.items)) return defaultDraft();
    return {
      ...defaultDraft(),
      ...parsed,
      items: parsed.items.map((item, index) => ({
        id: item.id || `item-${index + 1}`,
        title: item.title || '',
        subtitle: item.subtitle || '',
        amount: Number(item.amount) || 0,
      })),
    };
  } catch {
    return defaultDraft();
  }
}

function initialState(): WorkspaceState {
  return {
    activeScreen: initialScreen(),
    selectedEscrowId: '',
    user: EMPTY_USER,
    escrows: [],
    payoutMethods: [],
    counterparties: [],
    overviewActivity: [],
    securityActivity: [],
    depositDraft: loadDraft(),
    alerts: [],
  };
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong. Try again.';
}

function iconToType(iconName: string): PayoutMethodDto['type'] {
  if (iconName === 'currency_bitcoin') return 'crypto';
  if (iconName === 'payments') return 'paypal';
  if (iconName === 'public') return 'wise';
  if (iconName === 'account_balance') return 'bank';
  return 'other';
}

function deliveryDays(value: string): 7 | 14 | 30 {
  if (value.startsWith('7')) return 7;
  if (value.startsWith('30')) return 30;
  return 14;
}

export function TrustVaultProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<WorkspaceState>(initialState);
  const [authState, setAuthState] = useState<AuthState>('restoring');
  const [toast, setToast] = useState<ToastState | null>(null);
  const restored = useRef(false);

  const showToast = (message: string, tone: 'success' | 'info' | 'warning' = 'success') => {
    setToast({ id: Date.now(), message, tone });
  };

  const dismissToast = () => setToast(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(state.depositDraft));
    } catch {
      // Ignore storage quota errors.
    }
  }, [state.depositDraft]);

  const handleError = (error: unknown): void => {
    if (isSessionExpired(error)) {
      auth.clearJwtCache();
      setAuthState('anonymous');
      setState((prev) => ({
        ...prev,
        activeScreen: 'sign-in',
        user: EMPTY_USER,
        escrows: [],
        payoutMethods: [],
        counterparties: [],
        overviewActivity: [],
        securityActivity: [],
        alerts: [],
      }));
      showToast('Your session expired. Sign in again.', 'warning');
      return;
    }
    showToast(errorMessage(error), 'warning');
  };

  /**
   * Loads every server-backed surface in parallel. Returns the local display
   * name so callers can merge a freshly returned escrow without another fetch.
   */
  const refreshWorkspace = async (): Promise<string> => {
    const [overview, summaries, account, alerts] = await Promise.all([
      api.getOverview(),
      api.listEscrows(),
      api.getAccount(),
      api.listAlerts(),
    ]);

    const name = account.user.name;

    setState((prev) => ({
      ...prev,
      user: mapUserProfile(account.user, account),
      escrows: summaries.map((summary) => mapEscrow(summary, name)),
      payoutMethods: account.payoutMethods.map(mapPayoutMethod),
      counterparties: account.counterparties.map(mapCounterparty),
      securityActivity: account.securityActivity.map(mapSecurityActivity),
      overviewActivity: overview.recentActivity.map((entry) => ({
        id: entry.id,
        message: entry.message,
        timestamp: formatRelativeTime(entry.createdAt),
        escrowId: entry.escrowId ?? undefined,
      })),
      alerts: alerts.map(mapAlert),
      depositDraft: prev.depositDraft.buyerName.trim()
        ? prev.depositDraft
        : { ...prev.depositDraft, buyerName: name },
    }));

    return name;
  };

  const mergeDetail = (detail: EscrowDetailDto): void => {
    setState((prev) => {
      const mapped = mapEscrow(detail, prev.user.name, detail);
      const exists = prev.escrows.some((escrow) => escrow.id === mapped.id);
      return {
        ...prev,
        selectedEscrowId: mapped.id,
        escrows: exists
          ? prev.escrows.map((escrow) => (escrow.id === mapped.id ? mapped : escrow))
          : [mapped, ...prev.escrows],
      };
    });
  };

  const loadEscrowDetail = async (escrowId: string): Promise<void> => {
    try {
      const detail = await api.getEscrow(escrowId);
      mergeDetail(detail);
    } catch (error) {
      handleError(error);
    }
  };

  useEffect(() => {
    if (restored.current) return;
    restored.current = true;

    let cancelled = false;

    void (async () => {
      try {
        const session = await auth.getSession();
        if (cancelled) return;
        if (!session) {
          setAuthState('anonymous');
          return;
        }

        await refreshWorkspace();
        if (cancelled) return;

        setAuthState('authenticated');
        setState((prev) => ({
          ...prev,
          activeScreen: prev.activeScreen === 'reset-password' ? 'reset-password' : 'escrows',
        }));
      } catch {
        if (!cancelled) setAuthState('anonymous');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const navigate = (screen: ScreenId, escrowId?: string) => {
    setState((prev) => ({
      ...prev,
      activeScreen: screen,
      selectedEscrowId: escrowId ?? prev.selectedEscrowId,
    }));
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });

    if (screen === 'escrow-details') {
      const id = escrowId ?? state.selectedEscrowId;
      if (id) void loadEscrowDetail(id);
    }
  };

  const signIn = async (email: string, password: string): Promise<void> => {
    await auth.signIn(email, password);
    await refreshWorkspace();
    setAuthState('authenticated');
    setState((prev) => ({ ...prev, activeScreen: 'escrows' }));
    showToast('Signed in to Escrow', 'success');
  };

  const signUp = async (name: string, email: string, password: string): Promise<void> => {
    await auth.signUp(name, email, password);
    await auth.sendVerificationOtp(email);
  };

  const verifyEmail = async (
    email: string,
    otp: string,
  ): Promise<'authenticated' | 'verified'> => {
    await auth.verifyEmailOtp(email, otp);
    const session = await auth.getSession();
    if (!session) return 'verified';

    await refreshWorkspace();
    setAuthState('authenticated');
    setState((prev) => ({ ...prev, activeScreen: 'escrows' }));
    showToast('Email verified. Welcome to Escrow.', 'success');
    return 'authenticated';
  };

  const resendVerification = async (email: string): Promise<void> => {
    await auth.sendVerificationOtp(email);
    showToast('A new verification code is on its way.', 'info');
  };

  const requestPasswordReset = async (email: string): Promise<void> => {
    await auth.requestPasswordReset(email, `${window.location.origin}/reset-password`);
    showToast('If that email exists, a reset link has been sent.', 'info');
  };

  const resetPassword = async (token: string, newPassword: string): Promise<void> => {
    await auth.resetPassword(token, newPassword);
    auth.clearJwtCache();
    window.history.replaceState({}, '', '/');
    setState((prev) => ({ ...prev, activeScreen: 'sign-in' }));
    showToast('Password reset. Sign in with your new password.', 'success');
  };

  const signOut = async (): Promise<void> => {
    try {
      await auth.signOut();
    } catch {
      // Signing out locally is still correct if the upstream call fails.
    } finally {
      auth.clearJwtCache();
      setAuthState('anonymous');
      setState((prev) => ({
        ...prev,
        activeScreen: 'sign-in',
        selectedEscrowId: '',
        user: EMPTY_USER,
        escrows: [],
        payoutMethods: [],
        counterparties: [],
        overviewActivity: [],
        securityActivity: [],
        alerts: [],
      }));
    }
  };

  const runEscrowAction = async (
    action: () => Promise<EscrowDetailDto>,
    successMessage: string,
    tone: 'success' | 'warning' = 'success',
  ): Promise<void> => {
    try {
      const detail = await action();
      await refreshWorkspace();
      mergeDetail(detail);
      showToast(successMessage, tone);
    } catch (error) {
      handleError(error);
    }
  };

  const verifyDelivery = (escrowId: string): Promise<void> =>
    runEscrowAction(
      () => api.verifyDelivery(escrowId),
      'Delivery verification recorded in the audit trail',
    );

  const releaseFunds = (escrowId: string): Promise<void> =>
    runEscrowAction(() => api.releaseFunds(escrowId), 'Funds released and settlement finalised');

  const raiseDispute = (escrowId: string, reason: string): Promise<void> =>
    runEscrowAction(
      () => api.openDispute(escrowId, reason),
      'Dispute filed. Funds remain frozen in the vault.',
      'warning',
    );

  const saveDepositDraft = (draft: DepositDraft): void => {
    setState((prev) => ({ ...prev, depositDraft: draft }));
    showToast('Deposit draft saved on this device', 'info');
  };

  const createDepositEscrow = async (draft: DepositDraft): Promise<void> => {
    const items = draft.items
      .filter((item) => item.amount > 0)
      .map((item) => ({
        title: item.title.trim() || 'Escrow item',
        subtitle: item.subtitle.trim() || undefined,
        amountCents: Math.round(item.amount * 100),
      }));

    if (items.length === 0) {
      showToast('Add at least one item with a positive amount.', 'warning');
      return;
    }

    try {
      const detail = await api.createEscrow({
        title: items[0]!.title,
        buyerName: draft.buyerName.trim() || state.user.name,
        creatorEmail: draft.creatorEmail.trim() || undefined,
        fundingSource: draft.fundingSource,
        deliveryWindowDays: deliveryDays(draft.deliveryWindow),
        notes: draft.notes.trim() || undefined,
        items,
      });

      await refreshWorkspace();
      mergeDetail(detail);
      setState((prev) => ({
        ...prev,
        activeScreen: 'escrow-details',
        selectedEscrowId: detail.id,
        depositDraft: draft,
      }));
      showToast(
        `Ksh ${(detail.amountCents / 100).toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })} locked in vault ${detail.transactionCode}`,
        'success',
      );
    } catch (error) {
      handleError(error);
    }
  };

  const updateUserProfile = async (updates: Partial<UserProfile>): Promise<void> => {
    // Email is owned by Managed Better Auth and cannot be edited through the API.
    const payload: { name?: string; roleTitle?: string } = {};
    if (updates.name !== undefined) payload.name = updates.name;
    if (updates.roleTitle !== undefined) payload.roleTitle = updates.roleTitle;

    try {
      await api.updateProfile(payload);
      await refreshWorkspace();
      showToast('Profile settings updated', 'success');
    } catch (error) {
      handleError(error);
    }
  };

  const addPayoutMethod = async (method: Omit<PayoutMethod, 'id'>): Promise<void> => {
    try {
      await api.addPayoutMethod({
        type: iconToType(method.iconName),
        label: method.name,
        details: method.details,
      });
      await refreshWorkspace();
      showToast(`Added ${method.name} to payout methods`, 'success');
    } catch (error) {
      handleError(error);
    }
  };

  const markAllAlertsRead = async (): Promise<void> => {
    try {
      await api.markAllAlertsRead();
      setState((prev) => ({
        ...prev,
        alerts: prev.alerts.map((alert) => ({ ...alert, unread: false })),
      }));
    } catch (error) {
      handleError(error);
    }
  };

  const value = useMemo<TrustVaultContextValue>(
    () => ({
      activeScreen: state.activeScreen,
      selectedEscrowId: state.selectedEscrowId,
      isAuthenticated: authState === 'authenticated',
      isRestoring: authState === 'restoring',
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
      signUp,
      verifyEmail,
      resendVerification,
      requestPasswordReset,
      resetPassword,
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, authState, toast],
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
