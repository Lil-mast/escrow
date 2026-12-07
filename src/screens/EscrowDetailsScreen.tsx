import React, { useState } from 'react';
import { AppBar } from '../components/AppBar';
import { Modal } from '../components/Modal';
import { useTrustVault } from '../context/TrustVaultContext';
import { IMAGES } from '../data/seedData';
import { downloadAuditTrailJson, formatKsh, formatKshCompact } from '../utils/format';

interface EscrowDetailsScreenProps {
  onOpenMobileMenu: () => void;
}

export function EscrowDetailsScreen({ onOpenMobileMenu }: EscrowDetailsScreenProps) {
  const {
    escrows,
    selectedEscrowId,
    navigate,
    verifyDelivery,
    releaseFunds,
    raiseDispute,
    showToast,
  } = useTrustVault();

  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [releaseConfirmOpen, setReleaseConfirmOpen] = useState(false);

  const escrow =
    escrows.find((e) => e.id === selectedEscrowId) || escrows[0];

  const heroSrc = escrow.heroImage || escrow.thumbnail || IMAGES.brandIdentityHero;
  const serviceFee = escrow.amount * (escrow.feePercent / 100);

  const handleExportAudit = () => {
    downloadAuditTrailJson(escrow);
    showToast(`Audit trail exported for ${escrow.transactionCode}`, 'info');
  };

  const handleConfirmDispute = (e: React.FormEvent) => {
    e.preventDefault();
    raiseDispute(escrow.id, disputeReason.trim());
    setDisputeReason('');
    setDisputeOpen(false);
  };

  const handleConfirmRelease = () => {
    releaseFunds(escrow.id);
    setReleaseConfirmOpen(false);
  };

  const dotColor = (tone: string) => {
    if (tone === 'success') return 'bg-success';
    if (tone === 'danger') return 'bg-danger';
    if (tone === 'warning') return 'bg-warning';
    if (tone === 'tertiary') return 'bg-tertiary';
    return 'bg-primary';
  };

  return (
    <div className="max-w-5xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl flex flex-col gap-section">
      <AppBar
        title="Escrow Details"
        onOpenMobileMenu={onOpenMobileMenu}
        leadingAction={
          <button
            type="button"
            onClick={() => navigate('escrows')}
            aria-label="Back to Escrows"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface border border-line text-ink hover:bg-surface-2 transition-colors duration-state-change shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]">arrow_back</span>
          </button>
        }
      />

      {/* 1. Status Card with wide photo across top and progress bar */}
      <article className="rounded-lg bg-surface-2 border border-line overflow-hidden flex flex-col">
        <img
          src={heroSrc}
          alt={escrow.detailTitle || escrow.title}
          referrerPolicy="no-referrer"
          className="w-full h-48 object-cover border-b border-line"
        />
        <div className="p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-ink-2">Encrypted Deposit Status</span>
              <h2 className="font-headline text-headline-sm text-ink">
                {escrow.status === 'Completed'
                  ? 'Funds Settled & Released to Creator'
                  : escrow.status === 'Disputed'
                    ? 'Escrow Frozen Under Dispute Review'
                    : 'Funds Locked in Secure Escrow'}
              </h2>
              <p className="font-body text-body-md text-ink-2">
                {escrow.status === 'Completed'
                  ? `Ksh ${escrow.amount.toLocaleString()} settled via encrypted deposit to ${escrow.settlementRail}`
                  : escrow.status === 'Disputed'
                    ? 'Arbitration team is reviewing milestone evidence while funds remain protected.'
                    : 'Holding Ksh settled via encrypted deposit for verified buyer · Awaiting mutual delivery confirmation'}
              </p>
            </div>
            {escrow.status === 'Locked' && (
              <button
                type="button"
                onClick={() => verifyDelivery(escrow.id)}
                className="inline-flex items-center justify-center rounded-full bg-primary text-on-primary px-gutter-lg py-2.5 shrink-0 hover:bg-inverse transition-colors duration-state-change whitespace-nowrap"
              >
                <span className="font-label text-label-lg">Verify Delivery</span>
              </button>
            )}
          </div>
          <div
            className="w-full h-2 rounded-full bg-line overflow-hidden"
            role="progressbar"
            aria-valuenow={escrow.progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Escrow milestone progress"
          >
            <div
              style={{ width: `${escrow.progressPercent}%` }}
              className={`h-full rounded-full transition-all duration-300 ${
                escrow.status === 'Completed'
                  ? 'bg-success'
                  : escrow.status === 'Disputed'
                    ? 'bg-danger'
                    : 'bg-primary'
              }`}
            />
          </div>
        </div>
      </article>

      {/* 2. Detail Header */}
      <section className="rounded-lg bg-surface border border-line p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-lg">
        <div className="flex items-center gap-gutter-md">
          <img
            src={heroSrc}
            alt={escrow.detailTitle || escrow.title}
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-md object-cover border border-line shrink-0"
          />
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-sm text-ink">
              {escrow.detailTitle || escrow.title}
            </h2>
            <span className="font-body text-body-md text-ink-2">
              {escrow.status === 'Completed' ? 'Settled' : 'Active'} Escrow Transaction #
              {escrow.transactionCode}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-gutter-lg flex-wrap">
          <div className="flex items-center gap-gutter-lg">
            <div className="flex flex-col">
              <span className="font-title text-title-lg text-ink tabular-nums">
                {formatKshCompact(escrow.amount)}
              </span>
              <span className="font-label text-label-sm text-ink-2">Amount</span>
            </div>
            <div className="flex flex-col">
              <span className="font-title text-title-lg text-ink tabular-nums">
                {escrow.milestonesCount}
              </span>
              <span className="font-label text-label-sm text-ink-2">Milestones</span>
            </div>
            <div className="flex flex-col">
              <span className="font-title text-title-lg text-ink tabular-nums">
                {escrow.feePercent}%
              </span>
              <span className="font-label text-label-sm text-ink-2">Fee</span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleExportAudit}
            className="inline-flex items-center justify-center rounded-full bg-surface text-ink border border-line px-5 py-2 hover:bg-surface-2 transition-colors duration-state-change whitespace-nowrap shrink-0"
          >
            <span className="font-label text-label-md">Export Audit Trail</span>
          </button>
        </div>
      </section>

      {/* 3. Activity Timeline & 4. Property List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <section className="lg:col-span-6 flex flex-col gap-gutter-md">
          <h3 className="font-title text-title-lg text-ink">Verification Timeline</h3>
          <ol className="rounded-lg border border-line bg-surface p-gutter-lg flex flex-col gap-gutter-lg">
            {escrow.timeline.length === 0 ? (
              <li className="font-body text-body-md text-ink-2">
                Settled transaction — cryptographic signature archived.
              </li>
            ) : (
              escrow.timeline.map((evt) => (
                <li key={evt.id} className="flex items-center justify-between gap-gutter-md">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotColor(evt.tone)}`}
                      aria-hidden="true"
                    />
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-title text-title-md text-ink">{evt.actor}</span>
                      <span className="font-body text-body-sm text-ink-2">{evt.description}</span>
                    </div>
                  </div>
                  <span className="font-body text-body-sm text-ink-2 shrink-0">
                    {evt.timestamp}
                  </span>
                </li>
              ))
            )}
          </ol>
        </section>

        <section className="lg:col-span-6 flex flex-col gap-gutter-md">
          <h3 className="font-title text-title-lg text-ink">Escrow Terms &amp; Specifications</h3>
          <dl className="rounded-lg border border-line bg-surface divide-y divide-line">
            <div className="flex items-center justify-between gap-gutter-md px-gutter-lg py-3.5">
              <dt className="font-body text-body-sm text-ink-2">Transaction ID</dt>
              <dd className="font-label text-label-md text-ink tabular-nums">
                {escrow.transactionCode}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-gutter-md px-gutter-lg py-3.5">
              <dt className="font-body text-body-sm text-ink-2">Buyer</dt>
              <dd className="font-label text-label-md text-ink">{escrow.buyer}</dd>
            </div>
            <div className="flex items-center justify-between gap-gutter-md px-gutter-lg py-3.5">
              <dt className="font-body text-body-sm text-ink-2">Creator</dt>
              <dd className="font-label text-label-md text-ink">{escrow.creator}</dd>
            </div>
            <div className="flex items-center justify-between gap-gutter-md px-gutter-lg py-3.5">
              <dt className="font-body text-body-sm text-ink-2">Total Sale Price</dt>
              <dd className="font-label text-label-md text-ink tabular-nums">
                {formatKsh(escrow.amount)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-gutter-md px-gutter-lg py-3.5">
              <dt className="font-body text-body-sm text-ink-2">Platform Service Fee</dt>
              <dd className="font-label text-label-md text-ink tabular-nums">
                {formatKsh(serviceFee)} ({escrow.feePercent}%)
              </dd>
            </div>
            <div className="flex items-center justify-between gap-gutter-md px-gutter-lg py-3.5">
              <dt className="font-body text-body-sm text-ink-2">Deposit Type</dt>
              <dd className="font-label text-label-md text-ink">{escrow.depositType}</dd>
            </div>
            <div className="flex items-center justify-between gap-gutter-md px-gutter-lg py-3.5">
              <dt className="font-body text-body-sm text-ink-2">Inspection Window</dt>
              <dd className="font-label text-label-md text-ink">{escrow.inspectionWindow}</dd>
            </div>
            <div className="flex items-center justify-between gap-gutter-md px-gutter-lg py-3.5">
              <dt className="font-body text-body-sm text-ink-2">Settlement Rail</dt>
              <dd className="font-label text-label-md text-ink">{escrow.settlementRail}</dd>
            </div>
          </dl>
        </section>
      </div>

      {/* 5. Action Bar */}
      <section className="rounded-lg bg-surface-2 border border-line p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-2">
          <span
            className="material-symbols-outlined text-[20px] text-on-success-soft"
            aria-hidden="true"
          >
            shield
          </span>
          <span className="font-title text-title-md text-ink tabular-nums">
            {formatKsh(escrow.amount)}
          </span>
        </div>
        <div className="flex items-center justify-end gap-gutter-sm flex-wrap">
          {escrow.status === 'Locked' ? (
            <>
              <button
                type="button"
                onClick={() => setDisputeOpen(true)}
                className="inline-flex items-center justify-center rounded-full bg-danger-soft text-on-danger-soft px-gutter-lg py-2.5 hover:bg-danger hover:text-on-danger transition-colors duration-state-change whitespace-nowrap shrink-0"
              >
                <span className="font-label text-label-lg">Raise Dispute</span>
              </button>
              <button
                type="button"
                onClick={() => setReleaseConfirmOpen(true)}
                className="inline-flex items-center justify-center rounded-full bg-primary text-on-primary px-gutter-lg py-2.5 hover:bg-inverse transition-colors duration-state-change whitespace-nowrap shrink-0"
              >
                <span className="font-label text-label-lg">
                  Confirm Delivery &amp; Release Funds
                </span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => navigate('fund-deposit')}
              className="inline-flex items-center justify-center rounded-full bg-primary text-on-primary px-gutter-lg py-2.5 hover:bg-inverse transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              <span className="font-label text-label-lg">Fund New Deposit</span>
            </button>
          )}
        </div>
      </section>

      {/* Dispute Modal */}
      <Modal open={disputeOpen} onClose={() => setDisputeOpen(false)} title="Raise Escrow Dispute">
        <form onSubmit={handleConfirmDispute} className="flex flex-col gap-gutter-md">
          <p className="font-body text-body-md text-ink-2">
            Filing a dispute immediately freezes {formatKsh(escrow.amount)} in vault{' '}
            {escrow.transactionCode} until neutral arbitration concludes.
          </p>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-ink">Dispute Reason</span>
            <textarea
              required
              rows={3}
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              placeholder="Describe missing deliverables or milestone discrepancies..."
              className="w-full rounded-md bg-surface-2 border border-line px-3.5 py-2.5 text-body-md text-ink placeholder:text-ink-2 focus:bg-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </label>
          <div className="flex items-center justify-end gap-gutter-sm pt-2">
            <button
              type="button"
              onClick={() => setDisputeOpen(false)}
              className="rounded-full bg-surface border border-line text-ink px-5 py-2 font-label text-label-md hover:bg-surface-2"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-danger text-on-danger px-5 py-2 font-label text-label-md hover:opacity-90"
            >
              Freeze Funds &amp; Submit
            </button>
          </div>
        </form>
      </Modal>

      {/* Release Confirmation Modal */}
      <Modal
        open={releaseConfirmOpen}
        onClose={() => setReleaseConfirmOpen(false)}
        title="Confirm Delivery & Release Funds"
      >
        <div className="flex flex-col gap-gutter-md">
          <p className="font-body text-body-md text-ink-2">
            You are authorizing TrustVault to release{' '}
            <strong className="text-ink tabular-nums">{formatKsh(escrow.amount)}</strong> from
            vault {escrow.transactionCode} to <strong className="text-ink">{escrow.creator}</strong>{' '}
            via {escrow.settlementRail}.
          </p>
          <div className="rounded-md bg-surface-2 border border-line p-gutter-md flex items-center justify-between">
            <span className="font-body text-body-sm text-ink-2">Final Cryptographic Payout</span>
            <span className="font-title text-title-md text-ink tabular-nums">
              {formatKsh(escrow.amount)}
            </span>
          </div>
          <div className="flex items-center justify-end gap-gutter-sm pt-2">
            <button
              type="button"
              onClick={() => setReleaseConfirmOpen(false)}
              className="rounded-full bg-surface border border-line text-ink px-5 py-2 font-label text-label-md hover:bg-surface-2"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmRelease}
              className="rounded-full bg-primary text-on-primary px-5 py-2 font-label text-label-md hover:bg-inverse"
            >
              Confirm &amp; Release
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
