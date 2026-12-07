import React from 'react';
import { useTrustVault } from '../context/TrustVaultContext';
import { ScreenId } from '../types';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: ScreenId; label: string; icon: string }> = [
  { id: 'escrows', label: 'Escrows', icon: 'account_balance_wallet' },
  { id: 'overview', label: 'Overview', icon: 'dashboard' },
  { id: 'activity', label: 'Activity', icon: 'receipt_long' },
  { id: 'account', label: 'Account', icon: 'person' },
];

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const { activeScreen, user, navigate } = useTrustVault();

  const currentNavId: ScreenId =
    activeScreen === 'escrow-details' || activeScreen === 'fund-deposit'
      ? 'escrows'
      : activeScreen;

  const handleSelect = (id: ScreenId) => {
    navigate(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="w-64 shrink-0 border-r border-line bg-surface min-h-screen flex flex-col justify-between p-gutter-lg">
      <div className="flex flex-col gap-gutter-xl">
        <div className="flex items-center justify-between px-2">
          <button
            type="button"
            onClick={() => handleSelect('escrows')}
            className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
          >
            <div className="w-8 h-8 rounded-md bg-primary text-on-primary flex items-center justify-center font-headline text-title-md">
              T
            </div>
            <span className="font-title text-title-lg text-ink whitespace-nowrap">TrustVault</span>
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="md:hidden inline-flex items-center justify-center w-8 h-8 rounded-full text-ink-2 hover:bg-primary-soft hover:text-ink"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <nav aria-label="Primary navigation" className="flex flex-col gap-gutter-sm">
          <span className="font-label text-label-sm text-ink-2 px-3">Navigate</span>
          {NAV_ITEMS.map((item) => {
            const isActive = currentNavId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-full px-3.5 py-2.5 transition-colors duration-state-change text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  isActive
                    ? 'bg-primary text-on-primary'
                    : 'text-ink-2 hover:text-ink hover:bg-primary-soft'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="font-label text-label-lg">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <button
        type="button"
        onClick={() => handleSelect('account')}
        className="pt-gutter-md border-t border-line flex items-center gap-3 px-2 text-left hover:opacity-80 transition-opacity duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
      >
        <img
          src={user.avatar}
          alt={user.name}
          referrerPolicy="no-referrer"
          className="w-9 h-9 rounded-full object-cover border border-line shrink-0"
        />
        <div className="flex flex-col min-w-0">
          <span className="font-label text-label-md text-ink truncate">{user.name}</span>
          <span className="font-label text-label-sm text-ink-2">Signed in</span>
        </div>
      </button>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden md:flex shrink-0">{sidebarContent}</aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-primary/40"
            aria-hidden="true"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 flex h-full overflow-y-auto bg-surface">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
