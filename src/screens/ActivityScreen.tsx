import React, { useMemo, useState } from 'react';
import { AppBar } from '../components/AppBar';
import { useTrustVault } from '../context/TrustVaultContext';
import { downloadEscrowsCsv, formatKsh, formatKshCompact } from '../utils/format';

interface ActivityScreenProps {
  onOpenMobileMenu: () => void;
}

type ActivityFilter = 'all' | 'Locked' | 'Completed' | 'Disputed';

export function ActivityScreen({ onOpenMobileMenu }: ActivityScreenProps) {
  const { escrows, navigate, showToast } = useTrustVault();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ActivityFilter>('all');
  const [onlyMyEscrows, setOnlyMyEscrows] = useState(false);

  const activeLocked = useMemo(
    () => escrows.filter((e) => e.status === 'Locked'),
    [escrows]
  );
  const activeTotal = useMemo(
    () => activeLocked.reduce((sum, e) => sum + e.amount, 0),
    [activeLocked]
  );

  const activityRows = useMemo(() => {
    const base = escrows.filter((e) => e.showInActivity !== false);
    return base.filter((e) => {
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (onlyMyEscrows && e.status !== 'Locked') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const title = (e.activityTitle || e.title).toLowerCase();
        const buyer = (e.activityBuyer || e.buyer).toLowerCase();
        return (
          title.includes(q) ||
          buyer.includes(q) ||
          e.transactionCode.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [escrows, statusFilter, onlyMyEscrows, searchQuery]);

  const handleExportLog = () => {
    downloadEscrowsCsv(activityRows, 'trustvault-activity-log.csv');
    showToast('Activity log CSV exported', 'info');
  };

  return (
    <div className="max-w-5xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl flex flex-col gap-section">
      <AppBar title="Activity" onOpenMobileMenu={onOpenMobileMenu} />

      {/* 1. Status Card */}
      <article className="rounded-lg bg-surface-2 border border-line p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-ink-2">
            Vault Protection Status · TrustVault Encrypted Deposit
          </span>
          <h2 className="font-headline text-headline-md text-ink tabular-nums">
            {formatKshCompact(activeTotal)} active across {activeLocked.length} transactions
          </h2>
          <p className="font-body text-body-md text-ink-2">
            Waiting on both parties for delivery confirmation
          </p>
        </div>
        <footer className="shrink-0">
          <button
            type="button"
            onClick={() => navigate('escrow-details', activeLocked[0]?.id || 'tv-8842')}
            className="inline-flex items-center justify-center rounded-full bg-primary text-on-primary px-gutter-lg py-2.5 hover:bg-inverse transition-colors duration-state-change whitespace-nowrap"
          >
            <span className="font-label text-label-lg">Verify Delivery</span>
          </button>
        </footer>
      </article>

      {/* 2. Search Bar & 3. Filter Chips */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-sm flex-1 max-w-lg">
          <label className="relative flex items-center flex-1">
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
              placeholder="Search buyers, items, or deposits"
              className="w-full rounded-full bg-surface-2 border border-line pl-10 pr-4 py-2.5 text-body-md text-ink placeholder:text-ink-2 focus:bg-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-colors duration-state-change"
            />
          </label>
          <button
            type="button"
            onClick={() => setOnlyMyEscrows((p) => !p)}
            aria-pressed={onlyMyEscrows}
            className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 transition-colors duration-state-change shrink-0 whitespace-nowrap ${
              onlyMyEscrows
                ? 'bg-primary text-on-primary border-primary'
                : 'bg-surface border-line text-ink hover:bg-surface-2'
            }`}
          >
            <span className="font-label text-label-md">
              {onlyMyEscrows ? 'Locked Only' : 'All Escrows'}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-label-sm font-label tabular-nums ${
                onlyMyEscrows
                  ? 'bg-on-primary/20 text-on-primary'
                  : 'bg-primary-soft text-on-primary-soft'
              }`}
            >
              {onlyMyEscrows ? activeLocked.length : 1}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-gutter-xs flex-wrap" role="group" aria-label="Activity filters">
          {(
            [
              { id: 'all', label: 'All Active' },
              { id: 'Locked', label: 'Locked' },
              { id: 'Completed', label: 'Released' },
              { id: 'Disputed', label: 'Disputed' },
            ] as const
          ).map((chip) => {
            const selected = statusFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setStatusFilter(chip.id)}
                className={`rounded-full px-4 py-1.5 transition-colors duration-state-change whitespace-nowrap shrink-0 ${
                  selected
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface border border-line text-ink-2 hover:text-ink'
                }`}
              >
                <span className="font-label text-label-md">{chip.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. List */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <h2 className="font-headline text-headline-sm text-ink">Active Escrow Portfolio</h2>
            <span
              role="status"
              className="inline-flex items-center justify-center rounded-full bg-primary-soft text-on-primary-soft px-2.5 py-0.5 tabular-nums"
            >
              <span className="font-label text-label-sm">{activeLocked.length}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={handleExportLog}
            className="inline-flex items-center gap-1 rounded-full bg-primary-soft text-on-primary-soft px-4 py-2 hover:bg-line transition-colors duration-state-change whitespace-nowrap shrink-0"
          >
            <span className="font-label text-label-md">Export Log</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              chevron_right
            </span>
          </button>
        </div>

        <div className="rounded-lg border border-line bg-surface divide-y divide-line overflow-hidden">
          {activityRows.length === 0 ? (
            <div className="p-gutter-xl text-center flex flex-col items-center gap-3">
              <span className="font-title text-title-md text-ink">No matching activity</span>
              <span className="font-body text-body-sm text-ink-2">
                Adjust your search or status filter to view escrow ledger rows.
              </span>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                  setOnlyMyEscrows(false);
                }}
                className="rounded-full bg-primary-soft text-on-primary-soft px-4 py-2 font-label text-label-md hover:bg-line"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            activityRows.map((row) => {
              const title = row.activityTitle || row.title;
              const buyer = row.activityBuyer || row.buyer;
              const amount = row.activityAmount ?? row.amount;
              const thumb = row.activityThumb || row.thumbnail;
              const subtext = row.activityDelivery
                ? `Buyer: ${buyer} · ${formatKsh(amount)} · ${row.activityDelivery}`
                : `Buyer: ${buyer} · ${formatKsh(amount)} · ${row.deliveryLabel}`;

              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => navigate('escrow-details', row.id)}
                  className="w-full text-left flex items-center justify-between gap-gutter-md p-gutter-md hover:bg-surface-2 transition-colors duration-state-change"
                >
                  <div className="flex items-center gap-gutter-md min-w-0">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={title}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-md object-cover border border-line shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-md bg-surface-2 border border-line text-ink-2 flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                          {row.iconName || 'receipt_long'}
                        </span>
                      </div>
                    )}
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-title text-title-md text-ink truncate">{title}</span>
                      <span className="font-body text-body-sm text-ink-2 tabular-nums truncate">
                        {subtext}
                      </span>
                    </div>
                  </div>

                  {row.status === 'Locked' ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-soft text-on-warning-soft px-2.5 py-1 shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-warning" aria-hidden="true" />
                      <span className="font-label text-label-sm">Locked</span>
                    </span>
                  ) : row.status === 'Disputed' ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-danger-soft text-on-danger-soft px-2.5 py-1 shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-danger" aria-hidden="true" />
                      <span className="font-label text-label-sm">Disputed</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft text-on-success-soft px-2.5 py-1 shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                      <span className="font-label text-label-sm">Released</span>
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
