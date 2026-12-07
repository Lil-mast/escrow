import React, { useEffect, useRef, useState } from 'react';
import { useTrustVault } from '../context/TrustVaultContext';
import { formatKsh } from '../utils/format';

interface AppBarProps {
  title: string;
  onOpenMobileMenu: () => void;
  leadingAction?: React.ReactNode;
}

export function AppBar({ title, onOpenMobileMenu, leadingAction }: AppBarProps) {
  const { escrows, alerts, navigate, markAllAlertsRead } = useTrustVault();
  const [searchOpen, setSearchOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const alertsRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const unreadCount = alerts.filter((a) => a.unread).length;

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [searchOpen]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (alertsRef.current && !alertsRef.current.contains(e.target as Node)) {
        setAlertsOpen(false);
      }
    };
    if (alertsOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [alertsOpen]);

  const matchingEscrows = query.trim()
    ? escrows.filter((e) => {
        const q = query.toLowerCase();
        return (
          e.title.toLowerCase().includes(q) ||
          e.transactionCode.toLowerCase().includes(q) ||
          e.buyer.toLowerCase().includes(q) ||
          e.creator.toLowerCase().includes(q)
        );
      })
    : escrows.slice(0, 4);

  return (
    <>
      <header className="flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface border border-line text-ink hover:bg-surface-2 transition-colors duration-state-change shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]">menu</span>
          </button>
          {leadingAction}
          <h1 className="font-headline text-headline-lg text-ink truncate">{title}</h1>
        </div>

        <div className="flex items-center gap-gutter-sm shrink-0">
          <button
            type="button"
            aria-label="Search"
            onClick={() => {
              setAlertsOpen(false);
              setSearchOpen(true);
            }}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface border border-line text-ink hover:bg-surface-2 transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="material-symbols-outlined text-[20px]">search</span>
          </button>

          <div className="relative" ref={alertsRef}>
            <button
              type="button"
              aria-label="Alerts"
              aria-expanded={alertsOpen}
              onClick={() => setAlertsOpen((prev) => !prev)}
              className="relative inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface border border-line text-ink hover:bg-surface-2 transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="material-symbols-outlined text-[20px]">notifications</span>
              {unreadCount > 0 && (
                <span
                  aria-label={`${unreadCount} unread notifications`}
                  className="absolute top-2 right-2 w-2 h-2 rounded-full bg-warning"
                />
              )}
            </button>

            {alertsOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-lg bg-surface border border-line shadow-lg z-40 overflow-hidden">
                <div className="flex items-center justify-between px-gutter-md py-3 border-b border-line bg-surface-2">
                  <span className="font-title text-title-md text-ink">Notifications</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllAlertsRead}
                      className="font-label text-label-sm text-ink-2 hover:text-ink transition-colors"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="divide-y divide-line max-h-80 overflow-y-auto">
                  {alerts.map((alert) => (
                    <button
                      key={alert.id}
                      type="button"
                      onClick={() => {
                        setAlertsOpen(false);
                        if (alert.targetScreen) {
                          navigate(alert.targetScreen, alert.escrowId);
                        }
                      }}
                      className="w-full text-left px-gutter-md py-3 hover:bg-surface-2 transition-colors flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-label-md text-ink">{alert.title}</span>
                        <span className="font-body text-body-sm text-ink-2 shrink-0">
                          {alert.time}
                        </span>
                      </div>
                      <span className="font-body text-body-sm text-ink-2">
                        {alert.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Quick Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-primary/40"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-lg bg-surface border border-line shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-line">
              <span className="material-symbols-outlined text-[20px] text-ink-2">search</span>
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search vault ID, title, buyer, or creator..."
                className="flex-1 bg-transparent text-body-md text-ink placeholder:text-ink-2 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="inline-flex items-center justify-center w-8 h-8 rounded-full text-ink-2 hover:bg-surface-2 hover:text-ink"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="divide-y divide-line max-h-80 overflow-y-auto">
              {matchingEscrows.length === 0 ? (
                <div className="p-gutter-lg text-center font-body text-body-md text-ink-2">
                  No escrow vaults match &ldquo;{query}&rdquo;.
                </div>
              ) : (
                matchingEscrows.map((escrow) => (
                  <button
                    key={escrow.id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      setQuery('');
                      navigate('escrow-details', escrow.id);
                    }}
                    className="w-full text-left px-4 py-3 hover:bg-surface-2 transition-colors flex items-center justify-between gap-4"
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-title text-title-md text-ink truncate">
                        {escrow.title}
                      </span>
                      <span className="font-body text-body-sm text-ink-2 truncate">
                        {escrow.transactionCode} · Buyer: {escrow.buyer}
                      </span>
                    </div>
                    <div className="flex flex-col items-end shrink-0">
                      <span className="font-label text-label-md text-ink tabular-nums">
                        {formatKsh(escrow.amount)}
                      </span>
                      <span className="font-label text-label-sm text-ink-2">{escrow.status}</span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
