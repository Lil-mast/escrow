import React, { useMemo, useState } from 'react';
import { Modal } from '../components/Modal';
import { useTrustVault } from '../context/TrustVaultContext';
import { DepositDraft } from '../types';
import { formatKsh } from '../utils/format';

export function FundDepositScreen() {
  const { depositDraft, navigate, saveDepositDraft, createDepositEscrow, showToast } =
    useTrustVault();

  const [form, setForm] = useState<DepositDraft>(depositDraft);
  const [whitepaperOpen, setWhitepaperOpen] = useState(false);
  const [editingItems, setEditingItems] = useState(false);

  const subtotal = useMemo(
    () => form.items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
    [form.items]
  );
  const serviceFee = useMemo(() => subtotal * 0.01, [subtotal]);
  const total = useMemo(() => subtotal + serviceFee, [subtotal, serviceFee]);

  const handleSaveProfile = () => {
    saveDepositDraft(form);
  };

  const handleItemChange = (id: string, field: 'title' | 'subtitle' | 'amount', value: string) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === id
          ? {
              ...item,
              [field]: field === 'amount' ? Math.max(0, Number(value) || 0) : value,
            }
          : item
      ),
    }));
  };

  const handleLockFunds = () => {
    if (!form.buyerName.trim() || !form.creatorEmail.trim()) {
      showToast('Please enter both buyer name and creator email.', 'warning');
      return;
    }
    if (subtotal <= 0) {
      showToast('Deposit amount must be greater than Ksh 0.00.', 'warning');
      return;
    }
    if (!form.agreedToTerms) {
      showToast('Please accept the Escrow terms to lock funds.', 'warning');
      return;
    }
    createDepositEscrow(form);
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface-2 text-on-background font-body antialiased">
      {/* Modal Flow App Bar (close cross on left, no trailing controls) */}
      <header className="bg-surface border-b border-line px-gutter-md md:px-gutter-xl py-gutter-md">
        <div className="max-w-5xl mx-auto flex items-center gap-gutter-md">
          <button
            type="button"
            onClick={() => navigate('escrows')}
            aria-label="Close Fund Deposit"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-2 border border-line text-ink hover:bg-primary-soft transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
          <h1 className="font-headline text-headline-md text-ink">Fund Deposit</h1>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-gutter-md md:px-gutter-xl py-gutter-xl">
        <div className="max-w-5xl mx-auto flex flex-col gap-section">
          {/* 1. Banner */}
          <section
            role="region"
            aria-label="Escrow protection notice"
            className="rounded-lg bg-surface border border-line p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
          >
            <div className="flex items-start gap-gutter-md">
              <span className="w-10 h-10 rounded-full bg-success-soft text-on-success-soft flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  shield
                </span>
              </span>
              <div className="flex flex-col gap-0.5">
                <h2 className="font-title text-title-md text-ink">Secure Escrow Protection</h2>
                <p className="font-body text-body-md text-ink-2">
                  Funds are held in encrypted deposit until both parties confirm delivery in real
                  time.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setWhitepaperOpen(true)}
              className="font-label text-label-md text-ink hover:underline shrink-0 text-left sm:text-right"
            >
              Read Security Whitepaper
            </button>
          </section>

          {/* 2. Form & 3. Order Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
            <section className="lg:col-span-7 rounded-lg bg-surface border border-line p-gutter-lg flex flex-col gap-gutter-lg">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-headline text-headline-sm text-ink">
                  Encrypted Deposit Details
                </h2>
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  className="font-label text-label-md text-ink-2 hover:text-ink transition-colors duration-state-change"
                >
                  Save Deposit Profile
                </button>
              </div>

              <div className="flex flex-col gap-gutter-md">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-ink">Buyer Full Name</span>
                  <input
                    type="text"
                    value={form.buyerName}
                    onChange={(e) => setForm((p) => ({ ...p, buyerName: e.target.value }))}
                    className="w-full rounded-md bg-surface-2 border border-line px-3.5 py-2.5 text-body-md text-ink focus:bg-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <span className="font-body text-body-sm text-ink-2">
                    Must match verified identity
                  </span>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-ink">
                    Counterparty Creator Email
                  </span>
                  <input
                    type="email"
                    value={form.creatorEmail}
                    onChange={(e) => setForm((p) => ({ ...p, creatorEmail: e.target.value }))}
                    placeholder="creator@example.com"
                    className="w-full rounded-md bg-surface-2 border border-line px-3.5 py-2.5 text-body-md text-ink focus:bg-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <span className="font-body text-body-sm text-ink-2">
                    The verified recipient who will receive the funds
                  </span>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-ink">Escrow Funding Source</span>
                  <select
                    value={form.fundingSource}
                    onChange={(e) => setForm((p) => ({ ...p, fundingSource: e.target.value }))}
                    className="w-full rounded-md bg-surface-2 border border-line px-3.5 py-2.5 text-body-md text-ink focus:bg-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="•••• •••• •••• 4092, Ksh settled via encrypted deposit">
                      •••• •••• •••• 4092, Ksh settled via encrypted deposit
                    </option>
                    <option value="Chase Bank Checking ••4821">Chase Bank Checking ••4821</option>
                    <option value="Coinbase USDC Vault (0x71C...88a4)">
                      Coinbase USDC Vault (0x71C...88a4)
                    </option>
                  </select>
                  <span className="font-body text-body-sm text-ink-2">
                    Ksh settled via encrypted deposit
                  </span>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-ink">
                    Delivery Confirmation Window
                  </span>
                  <select
                    value={form.deliveryWindow}
                    onChange={(e) => setForm((p) => ({ ...p, deliveryWindow: e.target.value }))}
                    className="w-full rounded-md bg-surface-2 border border-line px-3.5 py-2.5 text-body-md text-ink focus:bg-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="14 Days">14 Days</option>
                    <option value="7 Days">7 Days</option>
                    <option value="30 Days">30 Days</option>
                  </select>
                  <span className="font-body text-body-sm text-ink-2">
                    Automatic release if no dispute is raised
                  </span>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-ink">Transaction Notes</span>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Optional milestone details for the creator"
                    className="w-full rounded-md bg-surface-2 border border-line px-3.5 py-2.5 text-body-md text-ink placeholder:text-ink-2 focus:bg-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </label>

                <label className="flex items-start gap-3 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.agreedToTerms}
                    onChange={(e) => setForm((p) => ({ ...p, agreedToTerms: e.target.checked }))}
                    className="mt-0.5 rounded border-line text-primary focus:ring-primary"
                  />
                  <span className="font-body text-body-sm text-ink">
                    I agree to Escrow terms and release conditions
                  </span>
                </label>
              </div>
            </section>

            {/* 3. Order Summary */}
            <aside className="lg:col-span-5 rounded-lg bg-surface border border-line p-gutter-lg flex flex-col gap-gutter-lg">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-headline text-headline-sm text-ink">Order Summary</h2>
                <button
                  type="button"
                  onClick={() => setEditingItems((prev) => !prev)}
                  className="font-label text-label-sm text-ink-2 hover:text-ink transition-colors"
                >
                  {editingItems ? 'Done' : 'Edit Items'}
                </button>
              </div>

              <div className="flex flex-col gap-gutter-md divide-y divide-line">
                {form.items.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`flex flex-col gap-2 ${idx > 0 ? 'pt-gutter-md' : ''}`}
                  >
                    {editingItems ? (
                      <div className="flex flex-col gap-2">
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => handleItemChange(item.id, 'title', e.target.value)}
                          className="w-full rounded-sm bg-surface-2 border border-line px-2.5 py-1.5 text-body-sm text-ink"
                        />
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={item.subtitle}
                            onChange={(e) => handleItemChange(item.id, 'subtitle', e.target.value)}
                            className="flex-1 rounded-sm bg-surface-2 border border-line px-2.5 py-1.5 text-body-sm text-ink-2"
                          />
                          <input
                            type="number"
                            min={0}
                            step={50}
                            value={item.amount}
                            onChange={(e) => handleItemChange(item.id, 'amount', e.target.value)}
                            className="w-28 rounded-sm bg-surface-2 border border-line px-2.5 py-1.5 text-body-sm text-ink text-right tabular-nums"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-gutter-md">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-label text-label-lg text-ink">{item.title}</span>
                          <span className="font-body text-body-sm text-ink-2">{item.subtitle}</span>
                        </div>
                        <span className="font-label text-label-lg text-ink tabular-nums shrink-0">
                          {formatKsh(item.amount)}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="border-t border-line pt-gutter-md flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-md text-ink-2">Subtotal</span>
                  <span className="font-body text-body-md text-ink tabular-nums">
                    {formatKsh(subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-md text-ink-2">
                    Standard service fee (1%)
                  </span>
                  <span className="font-body text-body-md text-ink tabular-nums">
                    {formatKsh(serviceFee)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-md text-ink-2">Encrypted Deposit Fee</span>
                  <span className="font-body text-body-md text-ink tabular-nums">Ksh 0.00</span>
                </div>
                <div className="flex items-center justify-between pt-gutter-sm border-t border-line">
                  <span className="font-title text-title-lg text-ink">Total</span>
                  <span className="font-headline text-headline-sm text-ink tabular-nums">
                    {formatKsh(total)}
                  </span>
                </div>
              </div>
            </aside>
          </div>

          {/* 4. Action Bar */}
          <section className="rounded-lg bg-surface border border-line p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px] text-ink" aria-hidden="true">
                lock
              </span>
              <span className="font-title text-title-md text-ink tabular-nums">
                {formatKsh(total)}
              </span>
            </div>
            <div className="flex items-center justify-end gap-gutter-sm flex-wrap">
              <button
                type="button"
                onClick={handleSaveProfile}
                className="inline-flex items-center justify-center rounded-full bg-surface text-ink border border-line px-gutter-lg py-2.5 hover:bg-surface-2 transition-colors duration-state-change whitespace-nowrap shrink-0"
              >
                <span className="font-label text-label-lg">Save Draft</span>
              </button>
              <button
                type="button"
                onClick={handleLockFunds}
                className="inline-flex items-center justify-center rounded-full bg-primary text-on-primary px-gutter-lg py-2.5 hover:bg-inverse transition-colors duration-state-change whitespace-nowrap shrink-0"
              >
                <span className="font-label text-label-lg tabular-nums">
                  Lock Funds · {formatKsh(total)}
                </span>
              </button>
            </div>
          </section>
        </div>
      </main>

      <Modal
        open={whitepaperOpen}
        onClose={() => setWhitepaperOpen(false)}
        title="Escrow Security Architecture"
      >
        <div className="flex flex-col gap-3">
          <p className="font-body text-body-md text-ink-2">
            Every Escrow Ksh deposit is isolated inside a dedicated cryptographic vault backed
            by regulated banking custody partners.
          </p>
          <ul className="flex flex-col gap-2 font-body text-body-sm text-ink">
            <li>1. Dual-signature release requires mutual buyer and creator confirmation.</li>
            <li>2. Automatic inspection countdown protects creators from silent stalls.</li>
            <li>3. Zero chargeback exposure once milestone artifacts are verified.</li>
          </ul>
          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={() => setWhitepaperOpen(false)}
              className="rounded-full bg-primary text-on-primary px-5 py-2 font-label text-label-md"
            >
              Close
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
