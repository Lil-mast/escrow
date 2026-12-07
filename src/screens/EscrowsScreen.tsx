import React, { useMemo, useState } from 'react';
import { AppBar } from '../components/AppBar';
import { useTrustVault } from '../context/TrustVaultContext';
import { EscrowStatus } from '../types';
import { downloadEscrowsCsv, formatKsh, formatKshCompact } from '../utils/format';

interface EscrowsScreenProps {
  onOpenMobileMenu: () => void;
}

export function EscrowsScreen({ onOpenMobileMenu }: EscrowsScreenProps) {
  const { escrows, navigate, showToast } = useTrustVault();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<EscrowStatus>('Locked');

  const activeEscrows = useMemo(
    () => escrows.filter((e) => e.status === 'Locked'),
    [escrows]
  );
  const completedEscrows = useMemo(
    () => escrows.filter((e) => e.status === 'Completed'),
    [escrows]
  );
  const disputedEscrows = useMemo(
    () => escrows.filter((e) => e.status === 'Disputed'),
    [escrows]
  );

  const activeVolume = useMemo(
    () => activeEscrows.reduce((sum, e) => sum + e.amount, 0),
    [activeEscrows]
  );

  const platformVolume = useMemo(() => {
    const baseCompleted = 48000;
    const extra = escrows
      .filter((e) => !e.id.startsWith('tv-88'))
      .reduce((sum, e) => sum + e.amount, 0);
    return baseCompleted + extra;
  }, [escrows]);

  const tabItems = useMemo(() => {
    const source =
      activeTab === 'Locked'
        ? activeEscrows
        : activeTab === 'Completed'
          ? completedEscrows
          : disputedEscrows;

    if (!searchQuery.trim()) return source;
    const q = searchQuery.toLowerCase();
    return source.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.transactionCode.toLowerCase().includes(q) ||
        e.buyer.toLowerCase().includes(q) ||
        e.creator.toLowerCase().includes(q)
    );
  }, [activeTab, activeEscrows, completedEscrows, disputedEscrows, searchQuery]);

  const recentCompleted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = completedEscrows.slice(0, 3);
    if (!q) return list;
    return completedEscrows.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.buyer.toLowerCase().includes(q) ||
        e.creator.toLowerCase().includes(q)
    );
  }, [completedEscrows, searchQuery]);

  const featuredEscrow = activeEscrows.find((e) => e.id === 'tv-8849') || activeEscrows[0] || escrows[0];

  const handleExport = () => {
    downloadEscrowsCsv(escrows);
    showToast('Escrow portfolio CSV exported', 'info');
  };

  return (
    <div className="max-w-5xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl flex flex-col gap-section">
      <AppBar title="Escrows" onOpenMobileMenu={onOpenMobileMenu} />

      {/* 1. Status Card */}
      <article className="rounded-lg bg-surface-2 border border-line p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-label text-label-sm text-ink-2">Latest Status Update</span>
            <span
              role="status"
              className="inline-flex items-center gap-1.5 rounded-full bg-success-soft text-on-success-soft px-2.5 py-1"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
              <span className="font-label text-label-sm">Just now</span>
            </span>
          </div>
          <h2 className="font-title text-title-lg text-ink">
            Buyer Verified Escrow Deposit Release
          </h2>
          <p className="font-body text-body-md text-ink-2">
            Funds for {featuredEscrow?.title || 'Mobile App UI Design System'} are now prepared for
            final cryptographic settlement.
          </p>
        </div>
        <footer className="shrink-0 flex items-center gap-gutter-sm flex-wrap">
          <button
            type="button"
            onClick={() => navigate('fund-deposit')}
            className="inline-flex items-center justify-center gap-gutter-xs rounded-full bg-surface text-ink border border-line px-gutter-lg py-2.5 hover:bg-primary-soft transition-colors duration-state-change whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span className="font-label text-label-lg">New Deposit</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('escrow-details', featuredEscrow?.id || 'tv-8842')}
            className="inline-flex items-center justify-center gap-gutter-sm rounded-full bg-primary text-on-primary px-gutter-lg py-2.5 hover:bg-inverse transition-colors duration-state-change whitespace-nowrap shrink-0"
          >
            <span className="font-label text-label-lg">View Audit Log</span>
          </button>
        </footer>
      </article>

      {/* 2. Search Bar & 3. Tabs */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <label className="relative flex items-center flex-1 max-w-md">
          <span
            className="material-symbols-outlined text-[20px] text-ink-2 absolute left-3.5 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search vault ID, buyer, or creator"
            className="w-full rounded-full bg-surface-2 border border-line pl-10 pr-4 py-2.5 text-body-md text-ink placeholder:text-ink-2 focus:bg-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-colors duration-state-change"
          />
        </label>

        <div>
          <div
            role="tablist"
            aria-label="Escrow status filter"
            className="inline-flex items-center gap-gutter-xs rounded-full bg-surface-2 p-1 border border-line"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'Locked'}
              onClick={() => setActiveTab('Locked')}
              className={`inline-flex items-center rounded-full px-4 py-1.5 transition-colors duration-state-change whitespace-nowrap shrink-0 ${
                activeTab === 'Locked'
                  ? 'bg-primary text-on-primary'
                  : 'text-ink-2 hover:text-ink'
              }`}
            >
              <span className="font-label text-label-md tabular-nums">
                Active {activeEscrows.length}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'Completed'}
              onClick={() => setActiveTab('Completed')}
              className={`inline-flex items-center rounded-full px-4 py-1.5 transition-colors duration-state-change whitespace-nowrap shrink-0 ${
                activeTab === 'Completed'
                  ? 'bg-primary text-on-primary'
                  : 'text-ink-2 hover:text-ink'
              }`}
            >
              <span className="font-label text-label-md tabular-nums">
                Completed {completedEscrows.length}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'Disputed'}
              onClick={() => setActiveTab('Disputed')}
              className={`inline-flex items-center rounded-full px-4 py-1.5 transition-colors duration-state-change whitespace-nowrap shrink-0 ${
                activeTab === 'Disputed'
                  ? 'bg-primary text-on-primary'
                  : 'text-ink-2 hover:text-ink'
              }`}
            >
              <span className="font-label text-label-md tabular-nums">
                Disputed {disputedEscrows.length}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* 4. Stat Tiles */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
        <article className="rounded-lg bg-surface border border-line p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
          <span className="font-body text-body-sm text-ink-2">Active Vaults</span>
          <span className="font-headline text-headline-md text-ink tabular-nums">
            {activeEscrows.length}
          </span>
        </article>
        <article className="rounded-lg bg-surface border border-line p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
          <span className="font-body text-body-sm text-ink-2">Escrow Volume</span>
          <span className="font-headline text-headline-md text-ink tabular-nums">
            {formatKshCompact(activeVolume)}
          </span>
        </article>
        <article className="rounded-lg bg-surface border border-line p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
          <span className="font-body text-body-sm text-ink-2">Platform Volume</span>
          <span className="font-headline text-headline-md text-ink tabular-nums">
            {formatKshCompact(platformVolume)}
          </span>
        </article>
        <article className="rounded-lg bg-surface border border-line p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
          <span className="font-body text-body-sm text-ink-2">Success Rate</span>
          <span className="font-headline text-headline-md text-ink tabular-nums">
            {disputedEscrows.length === 0 ? '100%' : '97%'}
          </span>
        </article>
      </section>

      {/* 5. List: Active / Filtered Escrow Vaults */}
      <section role="tabpanel" className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-md flex-wrap">
          <div className="flex items-center gap-gutter-sm">
            <h2 className="font-headline text-headline-sm text-ink">
              {activeTab === 'Locked'
                ? 'Active Escrow Vaults'
                : activeTab === 'Completed'
                  ? 'Completed Escrow Vaults'
                  : 'Disputed Escrow Vaults'}
            </h2>
            <span
              role="status"
              className="inline-flex items-center justify-center rounded-full bg-primary-soft text-on-primary-soft px-2.5 py-0.5 tabular-nums"
            >
              <span className="font-label text-label-sm">{tabItems.length}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-gutter-xs rounded-full bg-primary-soft text-on-primary-soft px-4 py-2 hover:bg-line transition-colors duration-state-change whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              download
            </span>
            <span className="font-label text-label-md">Export Report</span>
          </button>
        </div>

        <div className="rounded-lg border border-line bg-surface divide-y divide-line overflow-hidden">
          {tabItems.length === 0 ? (
            <div className="p-gutter-xl flex flex-col items-center justify-center text-center gap-3">
              <span className="material-symbols-outlined text-[28px] text-ink-2" aria-hidden="true">
                verified_user
              </span>
              <div className="flex flex-col gap-1">
                <span className="font-title text-title-md text-ink">
                  {searchQuery.trim()
                    ? 'No matching vaults found'
                    : activeTab === 'Disputed'
                      ? 'Zero active disputes'
                      : 'No active escrow vaults'}
                </span>
                <span className="font-body text-body-sm text-ink-2">
                  {searchQuery.trim()
                    ? 'Try clearing your search filter or switching status tabs.'
                    : activeTab === 'Disputed'
                      ? 'All current transactions are progressing smoothly with verified milestones.'
                      : 'Lock funds in a new encrypted escrow vault to get started.'}
                </span>
              </div>
              {searchQuery.trim() ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="rounded-full bg-primary-soft text-on-primary-soft px-4 py-2 font-label text-label-md hover:bg-line transition-colors"
                >
                  Clear Search
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('fund-deposit')}
                  className="rounded-full bg-primary text-on-primary px-5 py-2 font-label text-label-md hover:bg-inverse transition-colors"
                >
                  Create New Deposit
                </button>
              )}
            </div>
          ) : (
            tabItems.map((escrow) => (
              <button
                key={escrow.id}
                type="button"
                onClick={() => navigate('escrow-details', escrow.id)}
                className="w-full text-left flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md p-gutter-lg hover:bg-surface-2 transition-colors duration-state-change"
              >
                <div className="flex items-center gap-gutter-md min-w-0">
                  {escrow.thumbnail ? (
                    <img
                      src={escrow.thumbnail}
                      alt={escrow.title}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-md object-cover border border-line shrink-0"
                    />
                  ) : escrow.iconName ? (
                    <div className="w-11 h-11 rounded-md bg-surface-2 border border-line text-ink-2 flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                        {escrow.iconName}
                      </span>
                    </div>
                  ) : (
                    <div className="w-11 h-11 rounded-md bg-primary-soft text-on-primary-soft flex items-center justify-center shrink-0">
                      <span className="font-label text-label-lg">{escrow.initials || 'TV'}</span>
                    </div>
                  )}

                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-gutter-sm flex-wrap">
                      <span className="font-title text-title-md text-ink">{escrow.title}</span>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 ${
                          escrow.status === 'Locked'
                            ? 'bg-success-soft text-on-success-soft'
                            : escrow.status === 'Disputed'
                              ? 'bg-danger-soft text-on-danger-soft'
                              : 'bg-primary-soft text-on-primary-soft'
                        }`}
                      >
                        <span className="font-label text-label-sm">{escrow.subStatusLabel}</span>
                      </span>
                    </div>
                    <span className="font-body text-body-sm text-ink-2">
                      Buyer: {escrow.buyer} · Creator: {escrow.creator}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-gutter-lg shrink-0">
                  <div className="flex flex-col items-end gap-0.5">
                    <span className="font-title text-title-md text-ink tabular-nums">
                      {formatKsh(escrow.amount)}
                    </span>
                    <span className="font-body text-body-sm text-ink-2">
                      {escrow.deliveryLabel}
                    </span>
                  </div>
                  {escrow.status === 'Locked' ? (
                    <span
                      role="status"
                      className="inline-flex items-center gap-1.5 rounded-full bg-warning-soft text-on-warning-soft px-2.5 py-1"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-warning" aria-hidden="true" />
                      <span className="font-label text-label-sm">Locked</span>
                    </span>
                  ) : escrow.status === 'Disputed' ? (
                    <span
                      role="status"
                      className="inline-flex items-center gap-1.5 rounded-full bg-danger-soft text-on-danger-soft px-2.5 py-1"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-danger" aria-hidden="true" />
                      <span className="font-label text-label-sm">Disputed</span>
                    </span>
                  ) : (
                    <span
                      role="status"
                      className="inline-flex items-center gap-1.5 rounded-full bg-success-soft text-on-success-soft px-2.5 py-1"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                      <span className="font-label text-label-sm">Completed</span>
                    </span>
                  )}
                </div>
              </button>
            ))
          )}
        </div>
        <p className="font-body text-body-sm text-ink-2">
          All Ksh transactions protected by TrustVault 256-bit encryption
        </p>
      </section>

      {/* 6. List: Recent Completed Trades (shown on Active tab just like Stitch Escrows.html) */}
      {activeTab === 'Locked' && (
        <section className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <h2 className="font-headline text-headline-sm text-ink">Recent Completed Trades</h2>
              <span
                role="status"
                className="inline-flex items-center justify-center rounded-full bg-primary-soft text-on-primary-soft px-2.5 py-0.5 tabular-nums"
              >
                <span className="font-label text-label-sm">{completedEscrows.length}</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate('activity')}
              className="inline-flex items-center gap-gutter-xs rounded-full bg-surface border border-line text-ink px-4 py-2 hover:bg-surface-2 transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              <span className="font-label text-label-md">View History</span>
            </button>
          </div>

          <div className="rounded-lg border border-line bg-surface divide-y divide-line overflow-hidden">
            {recentCompleted.map((escrow) => (
              <button
                key={escrow.id}
                type="button"
                onClick={() => navigate('escrow-details', escrow.id)}
                className="w-full text-left flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md p-gutter-lg hover:bg-surface-2 transition-colors duration-state-change"
              >
                <div className="flex items-center gap-gutter-md min-w-0">
                  <div className="w-11 h-11 rounded-md bg-surface-2 border border-line text-ink flex items-center justify-center shrink-0">
                    <span className="font-label text-label-lg">{escrow.initials || 'TV'}</span>
                  </div>
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-gutter-sm flex-wrap">
                      <span className="font-title text-title-md text-ink">{escrow.title}</span>
                      <span className="inline-flex items-center rounded-full bg-primary-soft text-on-primary-soft px-2.5 py-0.5">
                        <span className="font-label text-label-sm">Settled</span>
                      </span>
                    </div>
                    <span className="font-body text-body-sm text-ink-2">
                      Buyer: {escrow.buyer} · Creator: {escrow.creator}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-gutter-lg shrink-0">
                  <div className="flex flex-col items-end gap-0.5">
                    <span className="font-title text-title-md text-ink tabular-nums">
                      {formatKsh(escrow.amount)}
                    </span>
                    <span className="font-body text-body-sm text-ink-2">
                      {escrow.deliveryLabel}
                    </span>
                  </div>
                  <span
                    role="status"
                    className="inline-flex items-center gap-1.5 rounded-full bg-success-soft text-on-success-soft px-2.5 py-1"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                    <span className="font-label text-label-sm">Completed</span>
                  </span>
                </div>
              </button>
            ))}
          </div>
          <p className="font-body text-body-sm text-ink-2">
            Settled via encrypted deposit through verified banking partners
          </p>
        </section>
      )}
    </div>
  );
}
