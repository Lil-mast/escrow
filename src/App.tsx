/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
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
import { SignInScreen } from './screens/SignInScreen';

function TrustVaultShell() {
  const { activeScreen, isAuthenticated } = useTrustVault();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (activeScreen === 'landing') {
    return (
      <>
        <LandingScreen />
        <Toast />
      </>
    );
  }

  if (!isAuthenticated || activeScreen === 'sign-in') {
    return (
      <>
        <SignInScreen />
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
  return (
    <TrustVaultProvider>
      <TrustVaultShell />
    </TrustVaultProvider>
  );
}
