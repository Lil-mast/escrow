import React, { useMemo, useState } from 'react';
import { AppBar } from '../components/AppBar';
import { Modal } from '../components/Modal';
import { useTrustVault } from '../context/TrustVaultContext';
import { formatKshCompact } from '../utils/format';

interface AccountScreenProps {
  onOpenMobileMenu: () => void;
}

export function AccountScreen({ onOpenMobileMenu }: AccountScreenProps) {
  const {
    user,
    escrows,
    payoutMethods,
    counterparties,
    securityActivity,
    updateUserProfile,
    addPayoutMethod,
    signOut,
    showToast,
  } = useTrustVault();

  const [certificateOpen, setCertificateOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [addMethodOpen, setAddMethodOpen] = useState(false);
  const [allCounterpartiesOpen, setAllCounterpartiesOpen] = useState(false);

  const [profileName, setProfileName] = useState(user.name);
  const [profileRole, setProfileRole] = useState(user.roleTitle);
  const [profileEmail, setProfileEmail] = useState(user.email);

  const [newMethodName, setNewMethodName] = useState('');
  const [newMethodDetails, setNewMethodDetails] = useState('');
  const [newMethodIcon, setNewMethodIcon] = useState('account_balance');

  const activeCount = useMemo(
    () => escrows.filter((e) => e.status === 'Locked').length,
    [escrows]
  );
  const activeVolume = useMemo(
    () => escrows.filter((e) => e.status === 'Locked').reduce((s, e) => s + e.amount, 0),
    [escrows]
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateUserProfile({
      name: profileName.trim() || user.name,
      roleTitle: profileRole.trim() || user.roleTitle,
    });
    setEditProfileOpen(false);
    showToast('Profile settings updated', 'success');
  };

  const handleAddMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMethodName.trim()) return;
    await addPayoutMethod({
      name: newMethodName.trim(),
      badgeLabel: 'Connected',
      badgeTone: 'soft',
      details: newMethodDetails.trim() || 'Ksh Settled · Instant Transfer · Verified',
      statusLabel: 'Linked',
      statusTone: 'soft',
      iconName: newMethodIcon,
    });
    setNewMethodName('');
    setNewMethodDetails('');
    setAddMethodOpen(false);
  };

  return (
    <div className="max-w-5xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl flex flex-col gap-section">
      <AppBar title="Account" onOpenMobileMenu={onOpenMobileMenu} />

      {/* 1. Status Card: Trust Score */}
      <article className="rounded-lg bg-surface-2 border border-line p-gutter-lg flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-lg">
        <div className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-ink-2">Trust Score</span>
          <h2 className="font-headline text-headline-md text-ink">{user.trustLevel}</h2>
          <p className="font-body text-body-md text-ink-2">
            Linked to encrypted deposit vault {user.vaultRef} · Fully compliant with counterparty
            security standards
          </p>
        </div>
        <div className="flex items-center gap-gutter-lg flex-wrap">
          <div className="flex items-center gap-gutter-md">
            <div className="rounded-md bg-surface border border-line px-4 py-2.5 flex flex-col">
              <span className="font-label text-label-sm text-ink-2">Dispute Rate</span>
              <span className="font-title text-title-lg text-ink tabular-nums">
                {user.disputeRate}
              </span>
            </div>
            <div className="rounded-md bg-surface border border-line px-4 py-2.5 flex flex-col">
              <span className="font-label text-label-sm text-ink-2">Avg Release</span>
              <span className="font-title text-title-lg text-ink tabular-nums">
                {user.avgRelease}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCertificateOpen(true)}
            className="inline-flex items-center justify-center rounded-full bg-primary text-on-primary px-gutter-lg py-2.5 hover:bg-inverse transition-colors duration-state-change whitespace-nowrap shrink-0"
          >
            <span className="font-label text-label-lg">View Certificate</span>
          </button>
        </div>
      </article>

      {/* 2. Detail Header */}
      <section className="rounded-lg bg-surface border border-line p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-lg">
        <div className="flex items-center gap-gutter-md">
          <img
            src={user.avatar}
            alt={user.name}
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-full object-cover border border-line shrink-0"
          />
          <div className="flex flex-col gap-0.5">
            <h2 className="font-headline text-headline-sm text-ink">{user.name}</h2>
            <span className="font-body text-body-md text-ink-2">{user.roleTitle}</span>
          </div>
        </div>

        <div className="flex items-center gap-gutter-lg flex-wrap">
          <div className="flex items-center gap-gutter-lg">
            <div className="flex flex-col">
              <span className="font-title text-title-lg text-ink tabular-nums">{activeCount}</span>
              <span className="font-label text-label-sm text-ink-2">Escrows</span>
            </div>
            <div className="flex flex-col">
              <span className="font-title text-title-lg text-ink tabular-nums">Ksh 48k</span>
              <span className="font-label text-label-sm text-ink-2">Volume</span>
            </div>
            <div className="flex flex-col">
              <span className="font-title text-title-lg text-ink tabular-nums">{user.rating}</span>
              <span className="font-label text-label-sm text-ink-2">Rating</span>
            </div>
          </div>
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => {
                setProfileName(user.name);
                setProfileRole(user.roleTitle);
                setProfileEmail(user.email);
                setEditProfileOpen(true);
              }}
              className="inline-flex items-center justify-center rounded-full bg-surface text-ink border border-line px-5 py-2 hover:bg-surface-2 transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              <span className="font-label text-label-md">Edit Profile</span>
            </button>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center justify-center rounded-full bg-primary-soft text-on-primary-soft px-4 py-2 hover:bg-line transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              <span className="font-label text-label-md">Sign Out</span>
            </button>
          </div>
        </div>
      </section>

      {/* 3. Stat Tiles */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
        <article className="rounded-lg bg-surface border border-line p-gutter-lg flex flex-col justify-between gap-1 h-full">
          <span className="font-label text-label-sm text-ink-2">Active Volume</span>
          <span className="font-headline text-headline-md text-ink tabular-nums">
            {formatKshCompact(activeVolume)}
          </span>
          <span className="font-body text-body-sm text-ink-2">+15% vs last month · Ksh 50k cap</span>
        </article>
        <article className="rounded-lg bg-surface border border-line p-gutter-lg flex flex-col justify-between gap-1 h-full">
          <span className="font-label text-label-sm text-ink-2">Total Volume</span>
          <span className="font-headline text-headline-md text-ink tabular-nums">Ksh 48,000</span>
          <span className="font-body text-body-sm text-ink-2">+8% lifetime volume · Level 4</span>
        </article>
        <article className="rounded-lg bg-surface border border-line p-gutter-lg flex flex-col justify-between gap-1 h-full">
          <span className="font-label text-label-sm text-ink-2">Platform Fee</span>
          <span className="font-headline text-headline-md text-ink tabular-nums">1.0%</span>
          <span className="font-body text-body-sm text-ink-2">Standard rate · added to sale</span>
        </article>
        <article className="rounded-lg bg-surface border border-line p-gutter-lg flex flex-col justify-between gap-1 h-full">
          <span className="font-label text-label-sm text-ink-2">Success Rate</span>
          <span className="font-headline text-headline-md text-ink tabular-nums">100%</span>
          <span className="font-body text-body-sm text-ink-2">+0.5% · 35 escrows</span>
        </article>
      </section>

      {/* 4. Connected Payout Methods */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <h2 className="font-headline text-headline-sm text-ink">Connected Payout Methods</h2>
            <span className="inline-flex items-center justify-center rounded-full bg-primary-soft text-on-primary-soft px-2.5 py-0.5 tabular-nums">
              <span className="font-label text-label-sm">{payoutMethods.length}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setAddMethodOpen(true)}
            className="inline-flex items-center gap-1 rounded-full bg-primary-soft text-on-primary-soft px-4 py-2 hover:bg-line transition-colors duration-state-change whitespace-nowrap shrink-0"
          >
            <span className="font-label text-label-md">Add Method</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              chevron_right
            </span>
          </button>
        </div>

        <div className="rounded-lg border border-line bg-surface divide-y divide-line overflow-hidden">
          {payoutMethods.map((method) => (
            <div key={method.id} className="flex items-center justify-between gap-gutter-md p-gutter-md">
              <div className="flex items-center gap-gutter-md min-w-0">
                <div className="w-10 h-10 rounded-md bg-surface-2 border border-line text-ink flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    {method.iconName}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-title text-title-md text-ink">{method.name}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-label-sm font-label ${
                        method.badgeTone === 'success'
                          ? 'bg-success-soft text-on-success-soft'
                          : method.badgeTone === 'outline'
                            ? 'bg-surface-2 border border-line text-ink-2'
                            : 'bg-primary-soft text-on-primary-soft'
                      }`}
                    >
                      {method.badgeLabel}
                    </span>
                  </div>
                  <span className="font-body text-body-sm text-ink-2">{method.details}</span>
                </div>
              </div>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-1 text-label-sm font-label shrink-0 ${
                  method.statusTone === 'success'
                    ? 'bg-success-soft text-on-success-soft'
                    : 'bg-primary-soft text-on-primary-soft'
                }`}
              >
                {method.statusLabel}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Verified Counterparties */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <h2 className="font-headline text-headline-sm text-ink">Verified Counterparties</h2>
            <span className="inline-flex items-center justify-center rounded-full bg-primary-soft text-on-primary-soft px-2.5 py-0.5 tabular-nums">
              <span className="font-label text-label-sm">12</span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setAllCounterpartiesOpen(true)}
            className="inline-flex items-center gap-1 rounded-full bg-surface border border-line text-ink px-4 py-2 hover:bg-surface-2 transition-colors duration-state-change whitespace-nowrap shrink-0"
          >
            <span className="font-label text-label-md">View All</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              open_in_new
            </span>
          </button>
        </div>

        <div className="rounded-lg border border-line bg-surface divide-y divide-line overflow-hidden">
          {counterparties.map((cp) => (
            <div key={cp.id} className="flex items-center justify-between gap-gutter-md p-gutter-md">
              <div className="flex items-center gap-gutter-md min-w-0">
                <div className="w-10 h-10 rounded-md bg-primary-soft text-on-primary-soft flex items-center justify-center shrink-0 font-label text-label-md">
                  {cp.initials}
                </div>
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-title text-title-md text-ink">{cp.name}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-label-sm font-label ${
                        cp.badgeTone === 'success'
                          ? 'bg-success-soft text-on-success-soft'
                          : 'bg-primary-soft text-on-primary-soft'
                      }`}
                    >
                      {cp.badgeLabel}
                    </span>
                  </div>
                  <span className="font-body text-body-sm text-ink-2 tabular-nums">
                    {cp.details}
                  </span>
                </div>
              </div>
              <span className="inline-flex items-center rounded-full bg-success-soft text-on-success-soft px-2.5 py-1 text-label-sm font-label shrink-0">
                {cp.statusLabel}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 6. Security Activity & 7. Account & Security Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <section className="lg:col-span-6 flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-sm text-ink">Security Activity</h2>
          <ol className="rounded-lg border border-line bg-surface p-gutter-lg flex flex-col gap-gutter-md">
            {securityActivity.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-gutter-md">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-primary shrink-0" aria-hidden="true" />
                  <span className="font-body text-body-md text-ink">{item.message}</span>
                </div>
                <span className="font-body text-body-sm text-ink-2 shrink-0">{item.timestamp}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="lg:col-span-6 flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-sm text-ink">
            Account &amp; Security Settings
          </h2>
          <dl className="rounded-lg border border-line bg-surface divide-y divide-line">
            <div className="flex items-center justify-between gap-gutter-md px-gutter-lg py-3.5">
              <dt className="font-body text-body-sm text-ink-2">Legal Name</dt>
              <dd className="font-label text-label-md text-ink">{user.name}</dd>
            </div>
            <div className="flex items-center justify-between gap-gutter-md px-gutter-lg py-3.5">
              <dt className="font-body text-body-sm text-ink-2">Account ID</dt>
              <dd className="font-label text-label-md text-ink tabular-nums">{user.accountId}</dd>
            </div>
            <div className="flex items-center justify-between gap-gutter-md px-gutter-lg py-3.5">
              <dt className="font-body text-body-sm text-ink-2">Default Currency</dt>
              <dd className="font-label text-label-md text-ink">{user.defaultCurrency}</dd>
            </div>
            <div className="flex items-center justify-between gap-gutter-md px-gutter-lg py-3.5">
              <dt className="font-body text-body-sm text-ink-2">Service Fee Model</dt>
              <dd className="font-label text-label-md text-ink">{user.feeModel}</dd>
            </div>
            <div className="flex items-center justify-between gap-gutter-md px-gutter-lg py-3.5">
              <dt className="font-body text-body-sm text-ink-2">Two-Factor Auth</dt>
              <dd className="font-label text-label-md text-ink">{user.twoFactor}</dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Certificate Modal */}
      <Modal
        open={certificateOpen}
        onClose={() => setCertificateOpen(false)}
        title="Identity Verification Certificate"
      >
        <div className="flex flex-col gap-4">
          <div className="rounded-md bg-surface-2 border border-line p-gutter-md flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm text-ink-2">Status</span>
              <span className="rounded-full bg-success-soft text-on-success-soft px-2.5 py-0.5 font-label text-label-sm">
                Level 3 Verified
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm text-ink-2">Holder</span>
              <span className="font-label text-label-md text-ink">{user.name}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm text-ink-2">Vault Reference</span>
              <span className="font-label text-label-md text-ink tabular-nums">
                {user.accountId} · {user.vaultRef}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm text-ink-2">Cryptographic Hash</span>
              <span className="font-label text-label-sm text-ink-2 tabular-nums">
                0x89f2...4c1a · SHA-256
              </span>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setCertificateOpen(false)}
              className="rounded-full bg-primary text-on-primary px-5 py-2 font-label text-label-md"
            >
              Done
            </button>
          </div>
        </div>
      </Modal>

      {/* Edit Profile Modal */}
      <Modal
        open={editProfileOpen}
        onClose={() => setEditProfileOpen(false)}
        title="Edit Verified Profile"
      >
        <form onSubmit={handleSaveProfile} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-ink">Legal Name</span>
            <input
              type="text"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="w-full rounded-md bg-surface-2 border border-line px-3.5 py-2.5 text-body-md text-ink focus:bg-surface focus:border-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-ink">Role Title</span>
            <input
              type="text"
              value={profileRole}
              onChange={(e) => setProfileRole(e.target.value)}
              className="w-full rounded-md bg-surface-2 border border-line px-3.5 py-2.5 text-body-md text-ink focus:bg-surface focus:border-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-ink">Email Address</span>
            <input
              type="email"
              value={profileEmail}
              readOnly
              aria-label="Email address (managed by authentication provider)"
              className="w-full rounded-md bg-surface border border-line px-3.5 py-2.5 text-body-md text-ink-2 focus:outline-none"
            />
            <span className="font-body text-body-xs text-ink-2 mt-1">
              Email is managed through your authentication provider. Use password reset to change credentials.
            </span>
          </label>
          <div className="flex justify-end gap-gutter-sm pt-2">
            <button
              type="button"
              onClick={() => setEditProfileOpen(false)}
              className="rounded-full bg-surface border border-line text-ink px-5 py-2 font-label text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-primary text-on-primary px-5 py-2 font-label text-label-md"
            >
              Save Changes
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Payout Method Modal */}
      <Modal
        open={addMethodOpen}
        onClose={() => setAddMethodOpen(false)}
        title="Connect Payout Method"
      >
        <form onSubmit={handleAddMethod} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-ink">Institution / Rail Name</span>
            <input
              required
              type="text"
              value={newMethodName}
              onChange={(e) => setNewMethodName(e.target.value)}
              placeholder="e.g., Equity Bank Kenya Business"
              className="w-full rounded-md bg-surface-2 border border-line px-3.5 py-2.5 text-body-md text-ink focus:bg-surface focus:border-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-ink">Rail Type</span>
            <select
              value={newMethodIcon}
              onChange={(e) => setNewMethodIcon(e.target.value)}
              className="w-full rounded-md bg-surface-2 border border-line px-3.5 py-2.5 text-body-md text-ink focus:bg-surface focus:border-primary focus:outline-none"
            >
              <option value="account_balance">Bank Checking / Wire</option>
              <option value="currency_bitcoin">Crypto USDC Vault</option>
              <option value="payments">Digital Wallet / Mobile Money</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-ink">Account Descriptor</span>
            <input
              type="text"
              value={newMethodDetails}
              onChange={(e) => setNewMethodDetails(e.target.value)}
              placeholder="e.g., Ending in ••3042 · Ksh Settled · Instant"
              className="w-full rounded-md bg-surface-2 border border-line px-3.5 py-2.5 text-body-md text-ink focus:bg-surface focus:border-primary focus:outline-none"
            />
          </label>
          <div className="flex justify-end gap-gutter-sm pt-2">
            <button
              type="button"
              onClick={() => setAddMethodOpen(false)}
              className="rounded-full bg-surface border border-line text-ink px-5 py-2 font-label text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-primary text-on-primary px-5 py-2 font-label text-label-md"
            >
              Connect Method
            </button>
          </div>
        </form>
      </Modal>

      {/* All Counterparties Modal */}
      <Modal
        open={allCounterpartiesOpen}
        onClose={() => setAllCounterpartiesOpen(false)}
        title="Verified Counterparty Directory"
        maxWidthClass="max-w-2xl"
      >
        <div className="divide-y divide-line max-h-96 overflow-y-auto">
          {counterparties.map((cp) => (
            <div key={cp.id} className="py-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-md bg-primary-soft text-on-primary-soft flex items-center justify-center font-label text-label-sm shrink-0">
                  {cp.initials}
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-title text-title-md text-ink truncate">{cp.name}</span>
                  <span className="font-body text-body-sm text-ink-2 truncate">{cp.details}</span>
                </div>
              </div>
              <span className="rounded-full bg-success-soft text-on-success-soft px-2.5 py-0.5 font-label text-label-sm shrink-0">
                {cp.statusLabel}
              </span>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
