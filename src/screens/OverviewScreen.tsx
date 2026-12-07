import React, { useMemo, useState } from 'react';
import { AppBar } from '../components/AppBar';
import { useTrustVault } from '../context/TrustVaultContext';
import { MONTHLY_CHART_DATA } from '../data/seedData';
import { formatKsh, formatKshCompact } from '../utils/format';

interface OverviewScreenProps {
  onOpenMobileMenu: () => void;
}

export function OverviewScreen({ onOpenMobileMenu }: OverviewScreenProps) {
  const { escrows, overviewActivity, navigate } = useTrustVault();
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  const activeVaults = useMemo(
    () => escrows.filter((e) => e.status === 'Locked'),
    [escrows]
  );
  const completedVaults = useMemo(
    () => escrows.filter((e) => e.status === 'Completed').slice(0, 3),
    [escrows]
  );

  const activeTotal = useMemo(
    () => activeVaults.reduce((sum, e) => sum + e.amount, 0),
    [activeVaults]
  );

  const platformVolume = useMemo(() => {
    const extra = escrows
      .filter((e) => !e.id.startsWith('tv-88'))
      .reduce((sum, e) => sum + e.amount, 0);
    return 48000 + extra;
  }, [escrows]);

  return (
    <div className="max-w-5xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl flex flex-col gap-section">
      <AppBar title="Overview" onOpenMobileMenu={onOpenMobileMenu} />

      {/* 1. Banner (Warning, non-dismissible, button on right) */}
      <section
        role="region"
        aria-label="Attention required"
        className="rounded-lg bg-warning-soft border border-line p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
      >
        <div className="flex items-center gap-gutter-md">
          <span
            className="material-symbols-outlined text-[22px] text-on-warning-soft shrink-0"
            aria-hidden="true"
          >
            warning
          </span>
          <p className="font-body text-body-md text-on-warning-soft">
            {activeVaults.length} active escrow vaults require mutual delivery confirmation before
            Dec 21 to avoid automatic inspection extensions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('activity')}
          className="inline-flex items-center justify-center rounded-full bg-primary text-on-primary px-5 py-2 shrink-0 hover:bg-inverse transition-colors duration-state-change whitespace-nowrap"
        >
          <span className="font-label text-label-md">Review Vaults</span>
        </button>
      </section>

      {/* 2. Status Card */}
      <article className="rounded-lg bg-surface-2 border border-line p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-lg">
        <div className="flex flex-col gap-1">
          <span className="font-label text-label-md text-ink-2">Active Escrow Portfolio</span>
          <span className="font-headline text-display-lg-mobile md:text-display-lg text-ink tabular-nums">
            {formatKsh(activeTotal)}
          </span>
        </div>
        <div className="flex items-center gap-gutter-xl">
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-ink-2">Total Volume</span>
            <span className="font-headline text-headline-sm text-ink tabular-nums">
              {formatKshCompact(platformVolume)}
            </span>
          </div>
          <div className="w-px h-10 bg-line" aria-hidden="true" />
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-ink-2">Service Fee</span>
            <span className="font-headline text-headline-sm text-ink tabular-nums">1.0%</span>
          </div>
        </div>
      </article>

      {/* 3. Stat Tiles */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
        <article className="rounded-lg bg-surface border border-line p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
          <span className="font-headline text-headline-md text-ink tabular-nums">
            {formatKshCompact(activeTotal)}
          </span>
          <span className="font-body text-body-sm text-ink-2">+15% vs last month</span>
        </article>
        <article className="rounded-lg bg-surface border border-line p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
          <span className="font-headline text-headline-md text-ink tabular-nums">
            {formatKshCompact(platformVolume)}
          </span>
          <span className="font-body text-body-sm text-ink-2">+8% vs last quarter</span>
        </article>
        <article className="rounded-lg bg-surface border border-line p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
          <span className="font-headline text-headline-md text-ink tabular-nums">1.0%</span>
          <span className="font-body text-body-sm text-ink-2">Flat fee vs 3.5% cards</span>
        </article>
        <article className="rounded-lg bg-surface border border-line p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
          <span className="font-headline text-headline-md text-ink tabular-nums">100%</span>
          <span className="font-body text-body-sm text-ink-2">+0.5% vs 90-day avg</span>
        </article>
      </section>

      {/* 4. Chart with Legend */}
      <section className="rounded-lg bg-surface border border-line p-gutter-lg flex flex-col gap-gutter-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-3">
            <h2 className="font-title text-title-lg text-ink">Escrow Volume Trend</h2>
            {hoveredMonth && (
              <span className="font-body text-body-sm text-ink-2 tabular-nums">
                {(() => {
                  const found = MONTHLY_CHART_DATA.find((m) => m.month === hoveredMonth);
                  if (!found) return null;
                  const lockedAmt = found.month === 'Dec' ? activeTotal : found.locked;
                  return `${found.month}: Settled ${formatKshCompact(found.settled)}${
                    lockedAmt > 0 ? ` · Locked ${formatKshCompact(lockedAmt)}` : ''
                  }`;
                })()}
              </span>
            )}
          </div>
          <div className="flex items-center gap-gutter-lg">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-sm bg-primary" aria-hidden="true" />
              <span className="font-label text-label-sm text-ink-2">Settled Volume</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-sm bg-tertiary" aria-hidden="true" />
              <span className="font-label text-label-sm text-ink-2">Active Locked</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <div className="grid grid-cols-6 gap-gutter-md items-end h-36 pt-4 border-b border-line">
            {MONTHLY_CHART_DATA.map((bar) => (
              <button
                key={bar.month}
                type="button"
                onMouseEnter={() => setHoveredMonth(bar.month)}
                onMouseLeave={() => setHoveredMonth(null)}
                onFocus={() => setHoveredMonth(bar.month)}
                onBlur={() => setHoveredMonth(null)}
                aria-label={`${bar.month} volume`}
                className="flex justify-center h-full items-end group focus:outline-none"
              >
                {bar.lockedPx ? (
                  <div className="w-full max-w-[44px] flex flex-col gap-1 items-center">
                    <div
                      style={{ height: `${bar.lockedPx}px` }}
                      className="w-full rounded-t-sm bg-tertiary group-hover:opacity-80 transition-opacity"
                    />
                    <div
                      style={{ height: `${bar.heightPx}px` }}
                      className="w-full bg-primary group-hover:opacity-85 transition-opacity"
                    />
                  </div>
                ) : (
                  <div
                    style={{ height: `${bar.heightPx}px` }}
                    className="w-full max-w-[44px] rounded-t-sm bg-primary group-hover:opacity-85 transition-opacity"
                  />
                )}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-6 gap-gutter-md text-center">
            {MONTHLY_CHART_DATA.map((bar) => (
              <span
                key={bar.month}
                className={`font-label text-label-sm ${
                  bar.month === 'Dec' || hoveredMonth === bar.month ? 'text-ink' : 'text-ink-2'
                }`}
              >
                {bar.month}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* 5. List 1 & 6. List 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
        <section className="flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-sm text-ink">Active Vaults</h2>
          <div className="rounded-lg border border-line bg-surface divide-y divide-line overflow-hidden">
            {activeVaults.slice(0, 4).map((escrow) => (
              <button
                key={escrow.id}
                type="button"
                onClick={() => navigate('escrow-details', escrow.id)}
                className="w-full text-left flex flex-col gap-1 p-gutter-md hover:bg-surface-2 transition-colors duration-state-change"
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="w-2 h-2 rounded-full bg-warning shrink-0" aria-hidden="true" />
                  <span className="font-title text-title-md text-ink">{escrow.title}</span>
                  <span className="inline-flex items-center rounded-full bg-warning-soft text-on-warning-soft px-2 py-0.5">
                    <span className="font-label text-label-sm">Locked</span>
                  </span>
                </div>
                <span className="font-body text-body-sm text-ink-2 pl-4 tabular-nums">
                  {formatKsh(escrow.amount)} · {escrow.buyer} ·{' '}
                  {escrow.deliveryLabel.replace('1% fee included · ', '')}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-sm text-ink">Recent Settlements</h2>
          <div className="rounded-lg border border-line bg-surface divide-y divide-line overflow-hidden">
            {completedVaults.map((escrow) => (
              <button
                key={escrow.id}
                type="button"
                onClick={() => navigate('escrow-details', escrow.id)}
                className="w-full text-left flex flex-col gap-1 p-gutter-md hover:bg-surface-2 transition-colors duration-state-change"
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="w-2 h-2 rounded-full bg-success shrink-0" aria-hidden="true" />
                  <span className="font-title text-title-md text-ink">{escrow.title}</span>
                  <span className="inline-flex items-center rounded-full bg-success-soft text-on-success-soft px-2 py-0.5">
                    <span className="font-label text-label-sm">Settled</span>
                  </span>
                </div>
                <span className="font-body text-body-sm text-ink-2 pl-4 tabular-nums">
                  {formatKsh(escrow.amount)} · {escrow.buyer} · {escrow.deliveryLabel}
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* 7. Activity Timeline */}
      <section className="flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-sm text-ink">Recent Activity</h2>
        <ol className="rounded-lg border border-line bg-surface p-gutter-lg flex flex-col gap-gutter-md">
          {overviewActivity.slice(0, 5).map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-gutter-md">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-2 h-2 rounded-full bg-primary shrink-0" aria-hidden="true" />
                {item.escrowId ? (
                  <button
                    type="button"
                    onClick={() => navigate('escrow-details', item.escrowId)}
                    className="font-body text-body-md text-ink text-left hover:underline truncate"
                  >
                    {item.message}
                  </button>
                ) : (
                  <span className="font-body text-body-md text-ink truncate">{item.message}</span>
                )}
              </div>
              <span className="font-body text-body-sm text-ink-2 shrink-0">{item.timestamp}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
