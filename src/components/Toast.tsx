import React from 'react';
import { useTrustVault } from '../context/TrustVaultContext';

export function Toast() {
  const { toast, dismissToast } = useTrustVault();
  if (!toast) return null;

  const badgeTone =
    toast.tone === 'success'
      ? 'bg-success-soft text-on-success-soft'
      : toast.tone === 'warning'
        ? 'bg-warning-soft text-on-warning-soft'
        : 'bg-primary-soft text-on-primary-soft';

  const iconName =
    toast.tone === 'success'
      ? 'check_circle'
      : toast.tone === 'warning'
        ? 'warning'
        : 'info';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 max-w-md rounded-lg bg-surface border border-line shadow-lg px-4 py-3 flex items-center gap-3"
    >
      <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${badgeTone}`}>
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
          {iconName}
        </span>
      </span>
      <span className="font-body text-body-md text-ink">{toast.message}</span>
      <button
        type="button"
        onClick={dismissToast}
        aria-label="Dismiss notification"
        className="inline-flex items-center justify-center w-7 h-7 rounded-full text-ink-2 hover:bg-surface-2 hover:text-ink shrink-0"
      >
        <span className="material-symbols-outlined text-[16px]">close</span>
      </button>
    </div>
  );
}
