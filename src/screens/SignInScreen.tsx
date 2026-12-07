import React, { useMemo, useState } from 'react';
import { Modal } from '../components/Modal';
import { useTrustVault } from '../context/TrustVaultContext';
import { IMAGES } from '../data/seedData';
import { formatKshCompact } from '../utils/format';

export function SignInScreen() {
  const { escrows, user, signIn, navigate, showToast } = useTrustVault();
  const [email, setEmail] = useState(user.email || 'julian@vance-creative.com');
  const [password, setPassword] = useState('••••••••••••');
  const [isSignUp, setIsSignUp] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState(user.email || 'julian@vance-creative.com');

  const activeVaults = useMemo(
    () => escrows.filter((e) => e.status === 'Locked'),
    [escrows]
  );
  const activeVolume = useMemo(
    () => activeVaults.reduce((sum, e) => sum + e.amount, 0),
    [activeVaults]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      showToast('Please enter your email address.', 'warning');
      return;
    }
    signIn(email);
  };

  const handleResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setResetOpen(false);
    showToast(`Recovery link sent to ${resetEmail}`, 'info');
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-background text-on-background font-body antialiased">
      {/* Left Value Proposition Panel */}
      <aside className="lg:col-span-6 bg-surface-2 border-b lg:border-b-0 lg:border-r border-line p-gutter-xl lg:p-14 flex flex-col justify-between gap-gutter-xl">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
          >
            <div className="w-9 h-9 rounded-md bg-primary text-on-primary flex items-center justify-center font-headline text-title-md">
              E
            </div>
            <span className="font-title text-title-lg text-ink">Escrow</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="font-label text-label-sm text-ink-2 hover:text-ink transition-colors"
          >
            ← Back to Home
          </button>
        </div>

        <div className="flex flex-col gap-gutter-lg max-w-lg">
          <div className="rounded-xl overflow-hidden border border-line bg-surface">
            <img
              src={IMAGES.authStudioHero}
              alt="Modern sunlit creative studio workspace"
              referrerPolicy="no-referrer"
              className="w-full h-56 object-cover"
            />
          </div>

          <div className="inline-flex items-center gap-2 self-start rounded-full bg-surface border border-line px-3 py-1">
            <span
              className="material-symbols-outlined text-[16px] text-on-success-soft"
              aria-hidden="true"
            >
              verified_user
            </span>
            <span className="font-label text-label-sm text-ink">Bank-Grade Escrow Security</span>
          </div>

          <h1 className="font-headline text-display-lg-mobile lg:text-display-lg text-ink text-balance">
            Transact with strangers securely, without fear of fraud.
          </h1>

          <p className="font-body text-body-lg text-ink-2 text-pretty">
            Escrow holds funds in encrypted custody until both parties confirm delivery in real
            time, backed by our transparent 1% service fee added to the sale price.
          </p>

          <ul className="flex flex-col gap-3 pt-2">
            <li className="flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-success-soft text-on-success-soft flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  bolt
                </span>
              </span>
              <span className="font-body text-body-md text-ink">
                Instant milestone release &amp; real-time tracking
              </span>
            </li>
            <li className="flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-success-soft text-on-success-soft flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  shield
                </span>
              </span>
              <span className="font-body text-body-md text-ink">
                Zero chargeback risk for creators &amp; small business
              </span>
            </li>
          </ul>
        </div>

        <div className="flex items-center justify-between pt-gutter-md border-t border-line gap-4 flex-wrap">
          <span className="font-body text-body-sm text-ink-2">256-bit encrypted Ksh deposit</span>
          <span className="font-label text-label-sm text-ink tabular-nums">
            {formatKshCompact(activeVolume)} active across {activeVaults.length} vaults
          </span>
        </div>
      </aside>

      {/* Right Auth Form Panel */}
      <main className="lg:col-span-6 bg-background flex items-center justify-center p-gutter-xl lg:p-14">
        <div className="w-full max-w-md flex flex-col gap-gutter-xl">
          <header className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-lg text-ink">
              {isSignUp ? 'Create Escrow Account' : 'Access Escrow'}
            </h2>
            <p className="font-body text-body-md text-ink-2">
              Secure escrow for verified buyers and creators
            </p>
          </header>

          <form className="flex flex-col gap-gutter-lg" onSubmit={handleSubmit}>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-ink">Email address</span>
              <input
                type="email"
                name="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full rounded-md bg-surface-2 border border-line px-3.5 py-2.5 text-body-md text-ink placeholder:text-ink-2 focus:bg-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-colors duration-state-change"
              />
            </label>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="password-input" className="font-label text-label-md text-ink">
                  Password
                </label>
                {!isSignUp && (
                  <button
                    type="button"
                    onClick={() => setResetOpen(true)}
                    className="font-label text-label-sm text-ink-2 hover:text-ink transition-colors duration-state-change"
                  >
                    Forgot your password?
                  </button>
                )}
              </div>
              <input
                id="password-input"
                type="password"
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-md bg-surface-2 border border-line px-3.5 py-2.5 text-body-md text-ink placeholder:text-ink-2 focus:bg-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-colors duration-state-change"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full bg-primary text-on-primary px-gutter-lg py-3 transition-colors duration-state-change ease-state-change hover:bg-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <span className="font-label text-label-lg">
                {isSignUp ? 'Create account' : 'Sign in'}
              </span>
            </button>
          </form>

          <div className="pt-gutter-md border-t border-line flex items-center justify-between">
            <span className="font-body text-body-sm text-ink-2">
              {isSignUp ? 'Already have an account?' : 'New here?'}
            </span>
            <button
              type="button"
              onClick={() => setIsSignUp((prev) => !prev)}
              className="font-label text-label-md text-ink hover:underline"
            >
              {isSignUp ? 'Sign in' : 'Create an account'}
            </button>
          </div>
        </div>
      </main>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset Escrow Password"
      >
        <form onSubmit={handleResetSubmit} className="flex flex-col gap-gutter-md">
          <p className="font-body text-body-md text-ink-2">
            Enter your verified email address to receive an encrypted password recovery link.
          </p>
          <input
            type="email"
            required
            value={resetEmail}
            onChange={(e) => setResetEmail(e.target.value)}
            className="w-full rounded-md bg-surface-2 border border-line px-3.5 py-2.5 text-body-md text-ink focus:bg-surface focus:border-primary focus:outline-none"
          />
          <div className="flex justify-end gap-gutter-sm pt-2">
            <button
              type="button"
              onClick={() => setResetOpen(false)}
              className="rounded-full bg-surface border border-line text-ink px-5 py-2 font-label text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-primary text-on-primary px-5 py-2 font-label text-label-md"
            >
              Send Recovery Link
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
