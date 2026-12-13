/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import MastheadReveal from './components/originkit/ui/masthead-reveal';
import { Sidebar } from './components/Sidebar';
import { Toast } from './components/Toast';
import { TrustVaultProvider, useTrustVault } from './context/TrustVaultContext';
import { AccountScreen } from './screens/AccountScreen';
import { ActivityScreen } from './screens/ActivityScreen';
import { EscrowDetailsScreen } from './screens/EscrowDetailsScreen';
import { EscrowsScreen } from './screens/EscrowsScreen';
import { FundDepositScreen } from './screens/FundDepositScreen';
import { LandingScreen } from './screens/LandingScreen';
import { OverviewScreen } from './screens/OverviewScreen';
import { ResetPasswordScreen } from './screens/ResetPasswordScreen';
import { SignInScreen } from './screens/SignInScreen';

function TrustVaultShell() {
  const { activeScreen, isAuthenticated, isRestoring } = useTrustVault();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // While the client is reconciling its session with the API, keep the shell
  // mounted but neutral so no screen flashes before auth state is known.
  if (isRestoring) {
    return (
      <>
        <LandingScreen />
        <Toast />
      </>
    );
  }

  if (activeScreen === 'landing') {
    return (
      <>
        <LandingScreen />
        <Toast />
      </>
    );
  }

  if (activeScreen === 'sign-in' || !isAuthenticated) {
    return (
      <>
        <SignInScreen />
        <Toast />
      </>
    );
  }

  if (activeScreen === 'reset-password') {
    return (
      <>
        <ResetPasswordScreen onBackToSignIn={() => {}} />
        <Toast />
      </>
    );
  }

  if (activeScreen === 'fund-deposit') {
    return (
      <>
        <FundDepositScreen />
        <Toast />
      </>
    );
  }

  return (
    <div className="min-h-screen flex bg-background">
      <Sidebar mobileOpen={mobileMenuOpen} onCloseMobile={() => setMobileMenuOpen(false)} />
      <main className="flex-1 min-w-0">
        {activeScreen === 'escrows' && (
          <EscrowsScreen onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        )}
        {activeScreen === 'overview' && (
          <OverviewScreen onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        )}
        {activeScreen === 'escrow-details' && (
          <EscrowDetailsScreen onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        )}
        {activeScreen === 'activity' && (
          <ActivityScreen onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        )}
        {activeScreen === 'account' && (
          <AccountScreen onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        )}
      </main>
      <Toast />
    </div>
  );
}

export default function App() {
  const [loading, setLoading] = useState(true);

  return (
    <TrustVaultProvider>
      <TrustVaultShell />
      {loading && (
        <MastheadReveal
          text="ESCROW"
          background="#151412"
          textColor="#EEEAE3"
          onComplete={() => setLoading(false)}
          style={{
            position: 'fixed',
            inset: 0,
            width: '100vw',
            height: '100dvh',
            minWidth: 0,
            minHeight: 0,
            zIndex: 50,
          }}
        />
      )}
    </TrustVaultProvider>
  );
}
