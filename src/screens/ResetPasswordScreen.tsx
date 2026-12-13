import React, { useState } from 'react';
import { useTrustVault } from '../context/TrustVaultContext';
import { IMAGES } from '../data/seedData';

interface ResetPasswordScreenProps {
  onBackToSignIn: () => void;
}

export function ResetPasswordScreen({ onBackToSignIn }: ResetPasswordScreenProps) {
  const { resetPassword, showToast } = useTrustVault();

  const [submitting, setSubmitting] = useState(false);
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');

    if (!token.trim()) {
      setMessage('A reset token is required.');
      return;
    }
    if (!newPassword || newPassword.length < 8) {
      setMessage('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await resetPassword(token.trim(), newPassword);
      setMessage('Password reset successfully. You can now sign in.');
      setTimeout(() => onBackToSignIn(), 1500);
    } catch (error) {
      if (error instanceof Error && error.message) {
        setMessage(error.message);
      } else {
        setMessage('Reset failed. Try requesting a new link.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Extract token from URL query params if present.
  const urlToken =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('token') ?? ''
      : '';

  React.useEffect(() => {
    if (urlToken && !token) setToken(urlToken);
  }, [urlToken, token]);

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-background text-on-background font-body antialiased">
      <aside className="lg:col-span-6 bg-surface-2 border-b lg:border-b-0 lg:border-r border-line p-gutter-xl lg:p-14 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToSignIn}
            className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
          >
            <div className="w-9 h-9 rounded-md bg-primary text-on-primary flex items-center justify-center font-headline text-title-md">
              E
            </div>
            <span className="font-title text-title-lg text-ink">Escrow</span>
          </button>
          <button
            type="button"
            onClick={onBackToSignIn}
            className="font-label text-label-sm text-ink-2 hover:text-ink transition-colors"
          >
            ← Back to Sign In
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

          <h1 className="font-headline text-display-lg-mobile lg:text-display-lg text-ink text-balance">
            Reset your password
          </h1>

          <p className="font-body text-body-lg text-ink-2 text-pretty">
            Choose a new password for your Escrow account. Your reset link remains valid until you
            use it or request a new one.
          </p>
        </div>
      </aside>

      <main className="lg:col-span-6 bg-background flex items-center justify-center p-gutter-xl lg:p-14">
        <div className="w-full max-w-md flex flex-col gap-gutter-xl">
          <header className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-lg text-ink">Create a new password</h2>
            <p className="font-body text-body-md text-ink-2">
              Enter the reset token from your email and choose a new password.
            </p>
          </header>

          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-lg">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-ink">Reset token</span>
              <input
                type="text"
                name="token"
                value={token}
                onChange={(e) => setToken(e.target.value.trim())}
                placeholder="Paste your reset token here"
                className="w-full rounded-md bg-surface-2 border border-line px-3.5 py-2.5 text-body-md text-ink placeholder:text-ink-2 focus:bg-surface focus:border-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-ink">New password</span>
              <input
                type="password"
                name="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-md bg-surface-2 border border-line px-3.5 py-2.5 text-body-md text-ink placeholder:text-ink-2 focus:bg-surface focus:border-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-ink">Confirm new password</span>
              <input
                type="password"
                name="confirm-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-md bg-surface-2 border border-line px-3.5 py-2.5 text-body-md text-ink placeholder:text-ink-2 focus:bg-surface focus:border-primary focus:outline-none"
              />
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full bg-primary text-on-primary px-gutter-lg py-3 transition-colors duration-state-change ease-state-change hover:bg-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <span className="font-label text-label-lg">Reset password</span>
            </button>
          </form>

          {message && (
            <div className="rounded-md bg-surface border border-line p-gutter-md flex items-start gap-3">
              <span className="material-symbols-outlined text-[18px] text-ink-2 shrink-0">
                info
              </span>
              <span className="font-body text-body-sm text-ink-2">{message}</span>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
