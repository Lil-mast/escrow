import React, { useCallback, useMemo, useState } from 'react';
import { Modal } from '../components/Modal';
import { useTrustVault } from '../context/TrustVaultContext';
import { IMAGES } from '../data/seedData';
import { formatKshCompact } from '../utils/format';

type View = 'sign-in' | 'sign-up' | 'verify';

interface FormErrors {
  email?: string;
  password?: string;
  name?: string;
  otp?: string;
}

export function SignInScreen() {
  const {
    isRestoring,
    signIn,
    signUp,
    verifyEmail,
    resendVerification,
    requestPasswordReset,
    showToast,
    user,
  } = useTrustVault();

  const [view, setView] = useState<View>('sign-in');
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [generalMessage, setGeneralMessage] = useState('');

  const [email, setEmail] = useState(user.email || '');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [otp, setOtp] = useState('');
  const [verifyEmailValue, setVerifyEmailValue] = useState(email || '');

  const activeVaults = useMemo(() => [], []);
  const activeVolume = useMemo(() => 0, []);

  const setError = useCallback((field: keyof FormErrors, message: string) => {
    setErrors((prev) => ({ ...prev, [field]: message }));
  }, []);

  const clearErrors = useCallback(() => {
    setErrors({});
    setGeneralMessage('');
  }, []);

  const errorMessage = (error: unknown): string => {
    if (error instanceof Error && error.message) return error.message;
    return 'Something went wrong. Try again.';
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErrors();
    if (!email.trim()) {
      setError('email', 'Please enter your email address.');
      return;
    }
    if (!password) {
      setError('password', 'Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
    } catch (error) {
      setGeneralMessage(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErrors();
    if (!name.trim()) {
      setError('name', 'Please enter your full name.');
      return;
    }
    if (!email.trim()) {
      setError('email', 'Please enter your email address.');
      return;
    }
    if (!password || password.length < 8) {
      setError('password', 'Password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await signUp(name.trim(), email.trim(), password);
      setView('verify');
      setVerifyEmailValue(email.trim());
      setGeneralMessage('An email verification code has been sent. Enter it below.');
    } catch (error) {
      setGeneralMessage(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErrors();
    if (!otp.trim()) {
      setError('otp', 'Please enter the verification code.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await verifyEmail(verifyEmailValue.trim(), otp.trim());
      if (result === 'authenticated') {
        setView('sign-in');
        setGeneralMessage('');
      }
    } catch (error) {
      setGeneralMessage(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    clearErrors();
    setSubmitting(true);
    try {
      await resendVerification(verifyEmailValue.trim());
      setGeneralMessage('A new verification code has been sent.');
    } catch (error) {
      setGeneralMessage(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = () => {
    setView('sign-in');
    requestPasswordReset(email.trim() || verifyEmailValue.trim());
    setGeneralMessage('If that email exists, a password reset link has been sent.');
  };

  const isSigningUp = view === 'sign-up';
  const isVerifying = view === 'verify';

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-background text-on-background font-body antialiased">
      {/* Left Value Proposition Panel */}
      <aside className="lg:col-span-6 bg-surface-2 border-b lg:border-b-0 lg:border-r border-line p-gutter-xl lg:p-14 flex flex-col justify-between gap-gutter-xl">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
            disabled
          >
            <div className="w-9 h-9 rounded-md bg-primary text-on-primary flex items-center justify-center font-headline text-title-md">
              E
            </div>
            <span className="font-title text-title-lg text-ink">Escrow</span>
          </button>
          <button
            type="button"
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
              {isSigningUp ? 'Create Escrow Account' : isVerifying ? 'Verify Email' : 'Access Escrow'}
            </h2>
            <p className="font-body text-body-md text-ink-2">
              Secure escrow for verified buyers and creators
            </p>
          </header>

          {isSigningUp ? (
            <form className="flex flex-col gap-gutter-lg" onSubmit={handleSignUp}>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-ink">Full name</span>
                <input
                  type="text"
                  name="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Julian Vance"
                  className={`w-full rounded-md bg-surface-2 border px-3.5 py-2.5 text-body-md text-ink placeholder:text-ink-2 focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary transition-colors duration-state-change ${
                    errors.name ? 'border-danger' : ''
                  }`}
                />
                {errors.name && (
                  <span className="font-body text-body-sm text-danger">{errors.name}</span>
                )}
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-ink">Email address</span>
                <input
                  type="email"
                  name="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className={`w-full rounded-md bg-surface-2 border px-3.5 py-2.5 text-body-md text-ink placeholder:text-ink-2 focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary transition-colors duration-state-change ${
                    errors.email ? 'border-danger' : ''
                  }`}
                />
                {errors.email && (
                  <span className="font-body text-body-sm text-danger">{errors.email}</span>
                )}
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-ink">Password</span>
                <input
                  type="password"
                  name="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`w-full rounded-md bg-surface-2 border px-3.5 py-2.5 text-body-md text-ink placeholder:text-ink-2 focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary transition-colors duration-state-change ${
                    errors.password ? 'border-danger' : ''
                  }`}
                />
                {errors.password && (
                  <span className="font-body text-body-sm text-danger">{errors.password}</span>
                )}
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full bg-primary text-on-primary px-gutter-lg py-3 transition-colors duration-state-change ease-state-change hover:bg-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                <span className="font-label text-label-lg">Create account</span>
              </button>

              <div className="pt-gutter-md border-t border-line flex items-center justify-between">
                <span className="font-body text-body-sm text-ink-2">Already have an account?</span>
                <button
                  type="button"
                  onClick={() => setView('sign-in')}
                  className="font-label text-label-md text-ink hover:underline"
                >
                  Sign in
                </button>
              </div>
            </form>
          ) : isVerifying ? (
            <form className="flex flex-col gap-gutter-lg" onSubmit={handleVerify}>
              <p className="font-body text-body-md text-ink-2">
                Enter the verification code sent to{' '}
                <span className="font-body text-body-md text-ink">
                  {verifyEmailValue}
                </span>
              </p>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-ink">Verification code</span>
                <input
                  type="text"
                  name="otp"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  className={`w-full rounded-md bg-surface-2 border px-3.5 py-2.5 text-body-md text-ink placeholder:text-ink-2 focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary transition-colors duration-state-change ${
                    errors.otp ? 'border-danger' : ''
                  }`}
                />
                {errors.otp && (
                  <span className="font-body text-body-sm text-danger">{errors.otp}</span>
                )}
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full bg-primary text-on-primary px-gutter-lg py-3 transition-colors duration-state-change ease-state-change hover:bg-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                <span className="font-label text-label-lg">Verify code</span>
              </button>

              <div className="flex items-center justify-between gap-gutter-sm">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleResend}
                  className="font-label text-label-md text-ink-2 hover:text-ink transition-colors"
                >
                  Didn't receive a code? Resend
                </button>
              </div>

              <div className="pt-gutter-md border-t border-line flex items-center justify-between">
                <span className="font-body text-body-sm text-ink-2">Already have an account?</span>
                <button
                  type="button"
                  onClick={() => setView('sign-in')}
                  className="font-label text-label-md text-ink hover:underline"
                >
                  Sign in
                </button>
              </div>
            </form>
          ) : (
            <form className="flex flex-col gap-gutter-lg" onSubmit={handleSignIn}>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-ink">Email address</span>
                <input
                  type="email"
                  name="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className={`w-full rounded-md bg-surface-2 border px-3.5 py-2.5 text-body-md text-ink placeholder:text-ink-2 focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary transition-colors duration-state-change ${
                    errors.email ? 'border-danger' : ''
                  }`}
                />
                {errors.email && (
                  <span className="font-body text-body-sm text-danger">{errors.email}</span>
                )}
              </label>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="password-input" className="font-label text-label-md text-ink">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="font-label text-label-sm text-ink-2 hover:text-ink transition-colors duration-state-change"
                  >
                    Forgot your password?
                  </button>
                </div>
                <input
                  id="password-input"
                  type="password"
                  name="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`w-full rounded-md bg-surface-2 border px-3.5 py-2.5 text-body-md text-ink placeholder:text-ink-2 focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary transition-colors duration-state-change ${
                    errors.password ? 'border-danger' : ''
                  }`}
                />
                {errors.password && (
                  <span className="font-body text-body-sm text-danger">{errors.password}</span>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full bg-primary text-on-primary px-gutter-lg py-3 transition-colors duration-state-change ease-state-change hover:bg-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                <span className="font-label text-label-lg">Sign in</span>
              </button>

              <div className="pt-gutter-md border-t border-line flex items-center justify-between">
                <span className="font-body text-body-sm text-ink-2">New here?</span>
                <button
                  type="button"
                  onClick={() => setView('sign-up')}
                  className="font-label text-label-md text-ink hover:underline"
                >
                  Create an account
                </button>
              </div>
            </form>
          )}

          {generalMessage && (
            <div className="rounded-md bg-surface border border-line p-gutter-md flex items-start gap-3">
              <span className="material-symbols-outlined text-[18px] text-ink-2 shrink-0">
                info
              </span>
              <span className="font-body text-body-sm text-ink-2">{generalMessage}</span>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
