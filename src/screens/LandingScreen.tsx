import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from '../components/Modal';
import { useTrustVault } from '../context/TrustVaultContext';
import { IMAGES } from '../data/seedData';
import { formatKsh } from '../utils/format';

interface StageItem {
  id: string;
  index: string;
  title: string;
  summary: string;
  vaultTitle: string;
  vaultCode: string;
  amount: number;
  buyer: string;
  statusLabel: string;
  progress: number;
  timelineLine: string;
  ctaLabel: string;
}

const STAGES: StageItem[] = [
  {
    id: 'lock',
    index: '01.',
    title: 'Lock Encrypted Deposit',
    summary:
      'Buyer funds the escrow vault in Ksh via bank rail or USDC. Funds sit in isolated custody before work starts.',
    vaultTitle: 'Custom Brand Identity Package',
    vaultCode: 'TV-8842',
    amount: 4500,
    buyer: 'Marcus Chen',
    statusLabel: 'Deposit Locked',
    progress: 25,
    timelineLine: 'Escrow locked Ksh 4,500.00 in encrypted custody',
    ctaLabel: 'Upload Milestone 1',
  },
  {
    id: 'track',
    index: '02.',
    title: 'Track Milestone Proof',
    summary:
      'Creators attach deliverables and source files directly to the transaction log with timestamped inspection windows.',
    vaultTitle: 'Mobile App UI Design System',
    vaultCode: 'TV-8849',
    amount: 7000,
    buyer: 'TechCorp Inc.',
    statusLabel: 'Under Inspection',
    progress: 60,
    timelineLine: 'Julian Vance uploaded Final Design Source Files v2.3',
    ctaLabel: 'Inspect Deliverables',
  },
  {
    id: 'verify',
    index: '03.',
    title: 'Mutual Delivery Sign-Off',
    summary:
      'Both parties confirm delivery inside the vault. No unilateral cancellations or surprise payment reversals.',
    vaultTitle: 'Limited Edition Vinyl Mastering',
    vaultCode: 'TV-8845',
    amount: 2750,
    buyer: 'Sarah Jenkins',
    statusLabel: 'Verified',
    progress: 85,
    timelineLine: 'Sarah Jenkins verified Milestone 2 delivery proof',
    ctaLabel: 'Confirm & Release',
  },
  {
    id: 'settle',
    index: '04.',
    title: 'Instant Bank Settlement',
    summary:
      'Cryptographic release routes funds straight to your verified bank checking or multicurrency account in 1.2 days average.',
    vaultTitle: 'E-Commerce Shopify Theme',
    vaultCode: 'TV-8831',
    amount: 3200,
    buyer: 'Apex Retail',
    statusLabel: 'Settled',
    progress: 100,
    timelineLine: 'Escrow released Ksh 3,200.00 to Chase Checking ••4821',
    ctaLabel: 'Download Receipt',
  },
];

const SCENARIOS = [
  {
    title: 'Design Sprints',
    detail: 'Protect brand identity systems, UI libraries, and vector handoffs across milestones.',
    icon: 'palette',
    escrowId: 'tv-8842',
  },
  {
    title: 'Audio Mastering',
    detail: 'Hold studio deposits while test pressings and lossless stems undergo review.',
    icon: 'graphic_eq',
    escrowId: 'tv-8845',
  },
  {
    title: 'Hardware Builds',
    detail: 'Verify custom modular rigs and physical builds prior to releasing final settlement.',
    icon: 'memory',
    escrowId: 'tv-8849',
  },
  {
    title: 'Web Engineering',
    detail: 'Tie staging deployment sign-offs directly to automated bank payout triggers.',
    icon: 'code',
    escrowId: 'tv-8802',
  },
  {
    title: 'Collectible Sales',
    detail: 'Transact safely on vintage cameras and rare equipment with tracked delivery.',
    icon: 'photo_camera',
    escrowId: 'tv-8819',
  },
];

const FAQS = [
  {
    q: 'How does the 1% Escrow service fee work?',
    a: 'Escrow charges a flat 1.0% fee added transparently to the sale price at deposit creation. There are no hidden card surcharges, monthly subscriptions, or withdrawal penalties.',
  },
  {
    q: 'What happens if a buyer stalls after receiving deliverables?',
    a: 'Every vault includes a fixed 7, 14, or 30-day inspection window agreed upon upfront. If no dispute is raised before the window closes, funds release automatically to the creator.',
  },
  {
    q: 'How are funds protected during an active dispute?',
    a: 'Raising a dispute immediately freezes the vault balance in custody. Both buyer and creator submit timestamped milestone evidence for neutral review before any settlement occurs.',
  },
  {
    q: 'Which settlement rails and currencies are supported?',
    a: 'Deposits settle in Ksh via encrypted bank transfer, Chase or Mercury checking, Wise multicurrency accounts, PayPal Business, or Coinbase USDC vaults.',
  },
];

export function LandingScreen() {
  const { navigate, showToast, isAuthenticated } = useTrustVault();

  // Synchronized scroll & interactive phone stage
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const stageRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Mobile navbar state
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Interactive Vault Settings state (Linea "Settings" section)
  const [inspectionWindow, setInspectionWindow] = useState<'7 Days' | '14 Days' | '30 Days'>('14 Days');
  const [autoRelease, setAutoRelease] = useState(true);
  const [dualSignOff, setDualSignOff] = useState(true);
  const [cryptoReceipt, setCryptoReceipt] = useState(true);
  const [feePayer, setFeePayer] = useState<'Buyer' | 'Split' | 'Creator'>('Buyer');
  const [settlementRail, setSettlementRail] = useState('Chase Bank Checking ••4821');

  // FAQ state
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Contact form state
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactTopic, setContactTopic] = useState('New Escrow Vault');
  const [contactNote, setContactNote] = useState('');
  const [contactSubmitted, setContactSubmitted] = useState(false);

  // Legal / Info modal for footer
  const [legalModal, setLegalModal] = useState<'terms' | 'privacy' | 'security' | null>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idx = Number((entry.target as HTMLElement).dataset.stageIndex);
            if (!Number.isNaN(idx)) {
              setActiveStageIdx(idx);
            }
          }
        });
      },
      { rootMargin: '-35% 0px -45% 0px', threshold: 0.2 }
    );

    stageRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const stage = STAGES[activeStageIdx];

  const sampleAmount = 10000;
  const sampleFee = 100;
  const buyerTotal = useMemo(() => {
    if (feePayer === 'Buyer') return sampleAmount + sampleFee;
    if (feePayer === 'Split') return sampleAmount + sampleFee / 2;
    return sampleAmount;
  }, [feePayer]);

  const scrollToSection = (id: string) => {
    setMobileNavOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim());
    if (!contactName.trim() || !emailValid) {
      showToast('Please provide your name and a valid email address.', 'warning');
      return;
    }
    setContactSubmitted(true);
    showToast('Inquiry received — our escrow desk will reply shortly.', 'success');
  };

  return (
    <div className="min-h-screen bg-background text-ink font-body antialiased">
      {/* 11. Navbar (Fixed / Sticky Top Bar Contract + Mobile Drawer) */}
      <header className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-line">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="font-headline text-title-lg text-ink tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
          >
            Escrow
          </button>

          <nav
            aria-label="Primary landing navigation"
            className="hidden md:flex items-center gap-7 text-body-md font-medium text-ink-2"
          >
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="hover:text-ink hover:underline underline-offset-4 transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('settings')}
              className="hover:text-ink hover:underline underline-offset-4 transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              Settings
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('reviews')}
              className="hover:text-ink hover:underline underline-offset-4 transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              Reviews
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('steps')}
              className="hover:text-ink hover:underline underline-offset-4 transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              Steps
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('faq')}
              className="hover:text-ink hover:underline underline-offset-4 transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              FAQ
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate(isAuthenticated ? 'escrows' : 'sign-in')}
              className="px-5 py-2 rounded-full bg-primary text-on-primary font-label text-label-md hover:bg-inverse transition-colors duration-state-change whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              {isAuthenticated ? 'Open App' : 'Sign In'}
            </button>
            <button
              type="button"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen((p) => !p)}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface border border-line text-ink hover:bg-surface-2"
            >
              <span className="material-symbols-outlined text-[20px]">
                {mobileNavOpen ? 'close' : 'menu'}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Nav Dropdown */}
        {mobileNavOpen && (
          <div className="md:hidden border-t border-line bg-surface px-6 py-4 flex flex-col gap-3">
            {[
              { id: 'features', label: 'Features' },
              { id: 'settings', label: 'Settings' },
              { id: 'reviews', label: 'Reviews' },
              { id: 'steps', label: 'Steps' },
              { id: 'faq', label: 'FAQ' },
              { id: 'contact', label: 'Contact' },
            ].map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => scrollToSection(link.id)}
                className="text-left py-2 font-body text-body-md text-ink hover:text-ink-2"
              >
                {link.label}
              </button>
            ))}
          </div>
        )}
      </header>

      <main>
        {/* 1. Headline / Hero Section over Photo */}
        <section className="max-w-6xl mx-auto px-6 pt-8 pb-16 md:pt-10 md:pb-20">
          <div className="relative rounded-xl overflow-hidden border border-line min-h-[460px] md:min-h-[540px] flex items-end">
            <img
              src={IMAGES.authStudioHero}
              alt="Sunlit creative workspace running Escrow transactions"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-[#1C1B19]/92 via-[#1C1B19]/60 to-[#1C1B19]/25"
              aria-hidden="true"
            />

            <div className="relative z-10 w-full p-8 md:p-14 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
              <div className="max-w-2xl flex flex-col gap-5">
                <p className="font-body text-body-sm text-[#E5DEC9] tracking-wide">
                  256-bit Encrypted Ksh Escrow · 1.0% Flat Fee · Dual-Party Verification
                </p>
                <h1 className="font-headline text-[clamp(2.25rem,4.5vw,3.75rem)] leading-[1.08] tracking-tight font-bold text-[#FAF7F2] text-balance">
                  Escrow protection built for independent work.
                </h1>
                <p className="font-body text-body-lg text-[#E5DEC9] max-w-xl leading-relaxed">
                  Lock client deposits in an encrypted vault before work begins, verify milestones
                  together, and release funds straight to your bank without chargeback risk.
                </p>
                <div className="flex items-center gap-5 pt-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => navigate('fund-deposit')}
                    className="rounded-full bg-[#F7F4EC] text-[#1F1E1C] px-7 py-3 font-label text-label-lg hover:bg-[#EAE4D7] transition-colors duration-state-change whitespace-nowrap shrink-0"
                  >
                    Start Escrow Deposit
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('escrows')}
                    className="font-label text-label-lg text-[#FAF7F2] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
                  >
                    Inspect live vaults →
                  </button>
                </div>
              </div>

              <div className="rounded-lg bg-[#1F1E1C]/85 backdrop-blur-sm border border-[#FAF7F2]/20 p-5 flex items-center gap-6 shrink-0">
                <div className="flex flex-col">
                  <span className="font-headline text-headline-md text-[#FAF7F2] tabular-nums">
                    Ksh 48,000
                  </span>
                  <span className="font-body text-body-sm text-[#D6CEBE]">Settled Volume</span>
                </div>
                <div className="w-px h-9 bg-[#FAF7F2]/20" aria-hidden="true" />
                <div className="flex flex-col">
                  <span className="font-headline text-headline-md text-[#FAF7F2] tabular-nums">
                    1.2 days
                  </span>
                  <span className="font-body text-body-sm text-[#D6CEBE]">Avg Release</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2 & 3. Synchronized Scroll/Click Stage + Interactive Phone Mockup + Features */}
        <section id="features" className="border-t border-line bg-surface-2/60 py-20">
          <div className="max-w-6xl mx-auto px-6 flex flex-col gap-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
              <div className="lg:col-span-5 flex flex-col gap-6">
                <div className="flex flex-col gap-2">
                  <span className="font-label text-label-md text-ink-2">
                    Interactive Vault Stage
                  </span>
                  <h2 className="font-headline text-[clamp(1.75rem,3vw,2.35rem)] leading-tight text-ink text-balance">
                    Follow every shilling from deposit to final payout.
                  </h2>
                </div>

                <div className="flex flex-col border-t border-line">
                  {STAGES.map((item, idx) => {
                    const isActive = idx === activeStageIdx;
                    return (
                      <button
                        key={item.id}
                        ref={(el) => {
                          stageRefs.current[idx] = el;
                        }}
                        data-stage-index={idx}
                        type="button"
                        onClick={() => setActiveStageIdx(idx)}
                        className={`text-left py-5 px-4 border-b border-line transition-colors duration-state-change flex flex-col gap-1.5 ${
                          isActive ? 'bg-surface' : 'hover:bg-surface/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-4">
                          <span className="font-title text-title-md text-ink">
                            {item.index} {item.title}
                          </span>
                          <span className="font-label text-label-sm text-ink-2 tabular-nums">
                            {item.progress}%
                          </span>
                        </div>
                        <p className="font-body text-body-sm text-ink-2 leading-relaxed">
                          {item.summary}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sticky HTML-Drawn Interactive Charcoal & Sand Phone Mockup */}
              <div className="lg:col-span-7 flex justify-center lg:sticky lg:top-24">
                <div className="w-full max-w-md rounded-[32px] bg-primary p-4 border border-ink shadow-xl">
                  <div className="rounded-[22px] bg-background border border-line overflow-hidden flex flex-col">
                    <div className="px-5 py-4 border-b border-line bg-surface flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-6 h-6 rounded-sm bg-primary text-on-primary flex items-center justify-center font-headline text-label-sm">
                          E
                        </div>
                        <span className="font-title text-title-md text-ink">Escrow</span>
                      </div>
                      <span className="font-label text-label-sm text-ink-2 tabular-nums">
                        #{stage.vaultCode}
                      </span>
                    </div>

                    <div className="p-5 flex flex-col gap-5">
                      <div className="rounded-lg bg-surface-2 border border-line p-4 flex flex-col gap-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-label text-label-sm text-ink-2">
                            {stage.statusLabel}
                          </span>
                          <span className="font-label text-label-sm text-ink tabular-nums">
                            {stage.progress}% complete
                          </span>
                        </div>

                        <div className="flex flex-col gap-0.5">
                          <span className="font-title text-title-lg text-ink">
                            {stage.vaultTitle}
                          </span>
                          <span className="font-body text-body-sm text-ink-2">
                            Buyer: {stage.buyer} · 1% fee included
                          </span>
                        </div>

                        <div className="font-headline text-headline-md text-ink tabular-nums">
                          {formatKsh(stage.amount)}
                        </div>

                        <div className="w-full h-2 rounded-full bg-line overflow-hidden">
                          <div
                            style={{ width: `${stage.progress}%` }}
                            className="h-full rounded-full bg-primary transition-all duration-300"
                          />
                        </div>
                      </div>

                      <div className="rounded-lg bg-surface border border-line p-4 flex flex-col gap-2">
                        <span className="font-label text-label-sm text-ink-2">
                          Latest Cryptographic Event
                        </span>
                        <p className="font-body text-body-md text-ink">{stage.timelineLine}</p>
                        <span className="font-body text-body-sm text-ink-2 tabular-nums">
                          Stage {activeStageIdx + 1} of {STAGES.length} · Verified Audit Log
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveStageIdx((prev) => (prev + 1) % STAGES.length)
                          }
                          className="flex-1 rounded-full bg-primary text-on-primary px-5 py-2.5 font-label text-label-md hover:bg-inverse transition-colors duration-state-change whitespace-nowrap"
                        >
                          {stage.ctaLabel}
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('escrow-details', stage.vaultCode.toLowerCase())}
                          className="rounded-full bg-surface border border-line text-ink px-4 py-2.5 font-label text-label-md hover:bg-surface-2 transition-colors duration-state-change whitespace-nowrap"
                        >
                          Open Vault
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Asymmetric Capabilities Bento Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-line">
              <article className="md:col-span-2 rounded-lg bg-surface border border-line p-8 flex flex-col justify-between gap-6">
                <div className="flex flex-col gap-2">
                  <span className="font-label text-label-md text-ink-2">01. Isolated Custody</span>
                  <h3 className="font-headline text-headline-sm text-ink">
                    Encrypted Ksh Escrow Vaults
                  </h3>
                  <p className="font-body text-body-lg text-ink-2 max-w-xl leading-relaxed">
                    Every project receives a dedicated vault ID with verified buyer identity checks
                    before production starts. Funds stay locked until milestone proof is uploaded
                    and acknowledged.
                  </p>
                </div>
                <div className="pt-4 border-t border-line flex items-center justify-between gap-4 flex-wrap text-body-sm text-ink-2">
                  <span>256-bit custody encryption · Real-time ledger export</span>
                  <button
                    type="button"
                    onClick={() => navigate('fund-deposit')}
                    className="font-label text-label-md text-ink hover:underline"
                  >
                    Create a vault →
                  </button>
                </div>
              </article>

              <article className="rounded-lg bg-primary text-on-primary p-8 flex flex-col justify-between gap-6">
                <div className="flex flex-col gap-2">
                  <span className="font-label text-label-md text-[#D6CEBE]">
                    02. Transparent Pricing
                  </span>
                  <h3 className="font-headline text-headline-sm text-on-primary">
                    1.0% Flat Service Fee
                  </h3>
                  <p className="font-body text-body-md text-[#E5DEC9] leading-relaxed">
                    Added cleanly to the sale price compared to 3.5% card processing fees. Zero
                    retainers or hidden payout deductions.
                  </p>
                </div>
                <span className="font-headline text-display-lg tabular-nums text-on-primary">
                  1.0%
                </span>
              </article>

              <article className="rounded-lg bg-surface border border-line p-8 flex flex-col justify-between gap-6">
                <div className="flex flex-col gap-2">
                  <span className="font-label text-label-md text-ink-2">03. Mutual Sign-Off</span>
                  <h3 className="font-headline text-headline-sm text-ink">
                    Dual-Signature Verification
                  </h3>
                  <p className="font-body text-body-md text-ink-2 leading-relaxed">
                    Track inspection windows (7, 14, or 30 days) with clear delivery logs so neither
                    side is left waiting indefinitely.
                  </p>
                </div>
                <span className="font-body text-body-sm text-ink-2 tabular-nums">
                  1.2 days average release time
                </span>
              </article>

              <article className="md:col-span-2 rounded-lg bg-surface border border-line p-8 flex flex-col justify-between gap-6">
                <div className="flex flex-col gap-2">
                  <span className="font-label text-label-md text-ink-2">
                    04. Dispute Protection
                  </span>
                  <h3 className="font-headline text-headline-sm text-ink">
                    Instant Arbitration Freeze &amp; Audit Trails
                  </h3>
                  <p className="font-body text-body-lg text-ink-2 max-w-xl leading-relaxed">
                    If scope discrepancies arise, either party can freeze the vault in one click.
                    Complete JSON and CSV audit logs preserve every upload, timestamp, and
                    inspection note.
                  </p>
                </div>
                <div className="pt-4 border-t border-line flex items-center justify-between gap-4 flex-wrap text-body-sm text-ink-2">
                  <span>0.0% unresolved dispute loss across 35 completed escrows</span>
                  <button
                    type="button"
                    onClick={() => navigate('activity')}
                    className="font-label text-label-md text-ink hover:underline"
                  >
                    View activity ledger →
                  </button>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* 4. Interactive Vault Settings (Linea "Settings" Section) */}
        <section id="settings" className="max-w-6xl mx-auto px-6 py-20 flex flex-col gap-10">
          <div className="max-w-2xl flex flex-col gap-3">
            <span className="font-label text-label-md text-ink-2">Vault Configuration</span>
            <h2 className="font-headline text-[clamp(1.75rem,3vw,2.35rem)] leading-tight text-ink text-balance">
              Configure inspection windows, payout rails, and release rules upfront.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 rounded-lg bg-surface border border-line divide-y divide-line">
              {/* Inspection Window */}
              <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-title-md text-ink">Inspection Window</span>
                  <span className="font-body text-body-sm text-ink-2">
                    Timeframe for buyer review before automated release
                  </span>
                </div>
                <div className="inline-flex items-center gap-1 p-1 rounded-full bg-surface-2 border border-line shrink-0">
                  {(['7 Days', '14 Days', '30 Days'] as const).map((win) => (
                    <button
                      key={win}
                      type="button"
                      onClick={() => setInspectionWindow(win)}
                      className={`px-3.5 py-1.5 rounded-full font-label text-label-sm transition-colors whitespace-nowrap ${
                        inspectionWindow === win
                          ? 'bg-primary text-on-primary'
                          : 'text-ink-2 hover:text-ink'
                      }`}
                    >
                      {win}
                    </button>
                  ))}
                </div>
              </div>

              {/* Fee Allocation */}
              <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-title-md text-ink">1.0% Fee Allocation</span>
                  <span className="font-body text-body-sm text-ink-2">
                    Choose how the flat escrow fee is split at checkout
                  </span>
                </div>
                <div className="inline-flex items-center gap-1 p-1 rounded-full bg-surface-2 border border-line shrink-0">
                  {(['Buyer', 'Split', 'Creator'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setFeePayer(mode)}
                      className={`px-3.5 py-1.5 rounded-full font-label text-label-sm transition-colors whitespace-nowrap ${
                        feePayer === mode
                          ? 'bg-primary text-on-primary'
                          : 'text-ink-2 hover:text-ink'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              {/* Toggles */}
              <div className="p-6 flex items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-title-md text-ink">
                    Auto-Release on Window Expiry
                  </span>
                  <span className="font-body text-body-sm text-ink-2">
                    Settle funds automatically if no dispute is logged within {inspectionWindow}
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoRelease}
                  onClick={() => setAutoRelease((p) => !p)}
                  className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                    autoRelease ? 'bg-primary' : 'bg-line'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-surface transition-transform ${
                      autoRelease ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="p-6 flex items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-title-md text-ink">
                    Dual-Signature Milestone Lock
                  </span>
                  <span className="font-body text-body-sm text-ink-2">
                    Require both buyer and creator signatures for early release
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={dualSignOff}
                  onClick={() => setDualSignOff((p) => !p)}
                  className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                    dualSignOff ? 'bg-primary' : 'bg-line'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-surface transition-transform ${
                      dualSignOff ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-title-md text-ink">Default Payout Rail</span>
                  <span className="font-body text-body-sm text-ink-2">
                    Destination for verified Ksh settlements
                  </span>
                </div>
                <select
                  value={settlementRail}
                  onChange={(e) => setSettlementRail(e.target.value)}
                  className="rounded-md bg-surface-2 border border-line px-3.5 py-2 text-body-sm text-ink focus:border-primary focus:outline-none"
                >
                  <option value="Chase Bank Checking ••4821">Chase Bank Checking ••4821</option>
                  <option value="Coinbase USDC Vault">Coinbase USDC Vault</option>
                  <option value="Wise Multicurrency Account">Wise Multicurrency Account</option>
                </select>
              </div>
            </div>

            {/* Live Policy Output Card */}
            <aside className="lg:col-span-5 rounded-lg bg-surface-2 border border-line p-6 flex flex-col gap-5">
              <div className="flex items-center justify-between">
                <span className="font-title text-title-md text-ink">Live Policy Preview</span>
                <button
                  type="button"
                  onClick={() => setCryptoReceipt((p) => !p)}
                  className="font-label text-label-sm text-ink-2 hover:text-ink"
                >
                  {cryptoReceipt ? 'SHA-256 Audit On' : 'Audit Off'}
                </button>
              </div>

              <dl className="divide-y divide-line border-y border-line">
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="font-body text-body-sm text-ink-2">Sample Milestone</dt>
                  <dd className="font-label text-label-md text-ink tabular-nums">
                    {formatKsh(sampleAmount)}
                  </dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="font-body text-body-sm text-ink-2">
                    Escrow Fee ({feePayer})
                  </dt>
                  <dd className="font-label text-label-md text-ink tabular-nums">
                    {formatKsh(sampleFee)} (1.0%)
                  </dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="font-body text-body-sm text-ink-2">Buyer Locks</dt>
                  <dd className="font-title text-title-md text-ink tabular-nums">
                    {formatKsh(buyerTotal)}
                  </dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="font-body text-body-sm text-ink-2">Inspection Rules</dt>
                  <dd className="font-label text-label-sm text-ink">
                    {inspectionWindow} · {autoRelease ? 'Auto-Release' : 'Manual Only'}
                  </dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="font-body text-body-sm text-ink-2">Payout Rail</dt>
                  <dd className="font-label text-label-sm text-ink truncate max-w-[200px]">
                    {settlementRail}
                  </dd>
                </div>
              </dl>

              <button
                type="button"
                onClick={() => navigate('fund-deposit')}
                className="w-full rounded-full bg-primary text-on-primary py-3 font-label text-label-md hover:bg-inverse transition-colors duration-state-change"
              >
                Use These Settings in New Deposit
              </button>
            </aside>
          </div>
        </section>

        {/* 5. Five Contexts Showcase (Linea 5-place grid) */}
        <section className="border-t border-line bg-surface py-16">
          <div className="max-w-6xl mx-auto px-6 flex flex-col gap-8">
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-md text-ink-2">Built For Every Deal</span>
              <h2 className="font-headline text-headline-md text-ink">
                Five workflows where neutral custody prevents disputes
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {SCENARIOS.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => navigate('escrow-details', item.escrowId)}
                  className="text-left rounded-lg bg-background border border-line p-5 flex flex-col gap-3 hover:border-ink transition-colors duration-state-change"
                >
                  <span
                    className="material-symbols-outlined text-[22px] text-ink"
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <div className="flex flex-col gap-1">
                    <span className="font-title text-title-md text-ink">{item.title}</span>
                    <span className="font-body text-body-sm text-ink-2 leading-relaxed">
                      {item.detail}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 6. Reviews (Social Proof) */}
        <section id="reviews" className="border-t border-line bg-surface-2/60 py-20">
          <div className="max-w-6xl mx-auto px-6 flex flex-col gap-10">
            <div className="flex flex-col gap-2">
              <span className="font-label text-label-md text-ink-2">Verified Reviews</span>
              <h2 className="font-headline text-headline-md text-ink">
                What buyers and creators report after switching to Escrow
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <blockquote className="rounded-lg bg-surface border border-line p-8 flex flex-col justify-between gap-6">
                <p className="font-body text-body-lg text-ink leading-relaxed">
                  &ldquo;Before Escrow we waited 21 days for wire approvals on brand sprints.
                  Locking milestones upfront cut our settlement cycle to 1.2 days with zero unpaid
                  revisions.&rdquo;
                </p>
                <footer className="font-body text-body-sm text-ink-2">
                  <strong className="text-ink font-semibold">Julian Vance</strong> · Creative
                  Director, Vance Creative · 35 completed escrows
                </footer>
              </blockquote>

              <blockquote className="rounded-lg bg-surface border border-line p-8 flex flex-col justify-between gap-6">
                <p className="font-body text-body-lg text-ink leading-relaxed">
                  &ldquo;Paying Ksh 28,400 across 12 external studio engagements felt risky until we
                  could inspect source files inside the vault before releasing each milestone.&rdquo;
                </p>
                <footer className="font-body text-body-sm text-ink-2">
                  <strong className="text-ink font-semibold">Marcus Chen</strong> · Head of Design,
                  Apex Studio Labs · 12 verified vaults
                </footer>
              </blockquote>

              <blockquote className="rounded-lg bg-surface border border-line p-8 flex flex-col justify-between gap-6">
                <p className="font-body text-body-lg text-ink leading-relaxed">
                  &ldquo;Our mastering studio moved 100% of custom vinyl commissions onto Escrow.
                  The 1% flat fee replaced 3.5% card surcharges and eliminated chargebacks.&rdquo;
                </p>
                <footer className="font-body text-body-sm text-ink-2">
                  <strong className="text-ink font-semibold">Sarah Jenkins</strong> · Mastering
                  Engineer, SoundWave Media · 8 settled vaults
                </footer>
              </blockquote>
            </div>
          </div>
        </section>

        {/* 7. Three-Step Setup Guide */}
        <section id="steps" className="max-w-6xl mx-auto px-6 py-20 flex flex-col gap-10">
          <div className="flex flex-col gap-2 max-w-xl">
            <span className="font-label text-label-md text-ink-2">Three-Step Setup</span>
            <h2 className="font-headline text-[clamp(1.75rem,3vw,2.35rem)] leading-tight text-ink">
              From agreement to funded vault in under three minutes.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 border-t border-line pt-8">
            <div className="flex flex-col gap-2">
              <span className="font-headline text-headline-lg text-ink-2 tabular-nums">01</span>
              <h3 className="font-title text-title-lg text-ink">
                Define deliverables &amp; window
              </h3>
              <p className="font-body text-body-md text-ink-2 leading-relaxed">
                Enter buyer and creator IDs, attach line items, and pick a 7, 14, or 30-day
                inspection window.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <span className="font-headline text-headline-lg text-ink-2 tabular-nums">02</span>
              <h3 className="font-title text-title-lg text-ink">Lock encrypted Ksh deposit</h3>
              <p className="font-body text-body-md text-ink-2 leading-relaxed">
                Fund via verified bank checking or USDC vault with a flat 1% fee visible upfront.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <span className="font-headline text-headline-lg text-ink-2 tabular-nums">03</span>
              <h3 className="font-title text-title-lg text-ink">Confirm delivery &amp; settle</h3>
              <p className="font-body text-body-md text-ink-2 leading-relaxed">
                Once both sides verify delivery, funds settle directly to your connected payout
                rail.
              </p>
            </div>
          </div>
        </section>

        {/* 8. FAQ Section */}
        <section id="faq" className="border-t border-line bg-surface py-20">
          <div className="max-w-4xl mx-auto px-6 flex flex-col gap-8">
            <div className="flex flex-col gap-2">
              <span className="font-label text-label-md text-ink-2">Questions</span>
              <h2 className="font-headline text-headline-lg text-ink">
                Frequently asked questions
              </h2>
            </div>

            <div className="border-y border-line divide-y divide-line">
              {FAQS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={item.q} className="py-5">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full text-left flex items-center justify-between gap-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
                    >
                      <span className="font-title text-title-md text-ink">{item.q}</span>
                      <span
                        className="material-symbols-outlined text-[20px] text-ink-2 shrink-0"
                        aria-hidden="true"
                      >
                        {isOpen ? 'remove' : 'add'}
                      </span>
                    </button>
                    {isOpen && (
                      <p className="font-body text-body-md text-ink-2 pt-3 pr-8 leading-relaxed">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 9. Closing Call to Action (CTA) */}
        <section className="max-w-6xl mx-auto px-6 py-16">
          <div className="rounded-xl bg-primary text-on-primary p-10 md:p-14 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-xl flex flex-col gap-3">
              <span className="font-label text-label-md text-[#D6CEBE]">Ready to transact</span>
              <h2 className="font-headline text-[clamp(1.75rem,3vw,2.5rem)] leading-tight text-on-primary text-balance">
                Open your first encrypted escrow vault today.
              </h2>
              <p className="font-body text-body-lg text-[#E5DEC9] leading-relaxed">
                Inspect the active portfolio, verify milestone deliveries, or lock a new Ksh deposit
                directly inside the Escrow workspace.
              </p>
            </div>
            <div className="flex items-center gap-4 flex-wrap shrink-0">
              <button
                type="button"
                onClick={() => navigate('escrows')}
                className="rounded-full bg-[#F7F4EC] text-[#1F1E1C] px-6 py-3 font-label text-label-lg hover:bg-[#EAE4D7] transition-colors duration-state-change whitespace-nowrap shrink-0"
              >
                Open Escrows Dashboard
              </button>
              <button
                type="button"
                onClick={() => navigate('fund-deposit')}
                className="rounded-full border border-[#FAF7F2]/30 text-[#FAF7F2] px-6 py-3 font-label text-label-lg hover:bg-[#FAF7F2]/10 transition-colors duration-state-change whitespace-nowrap shrink-0"
              >
                Fund Deposit
              </button>
            </div>
          </div>
        </section>

        {/* 10. Contact Form */}
        <section id="contact" className="border-t border-line bg-surface py-20">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5 flex flex-col gap-4">
              <span className="font-label text-label-md text-ink-2">Contact</span>
              <h2 className="font-headline text-headline-lg text-ink text-balance">
                Talk directly with Escrow Operations
              </h2>
              <p className="font-body text-body-md text-ink-2 leading-relaxed">
                Questions about high-volume enterprise vaults, custom inspection periods, or
                multicurrency payout rails? Send our desk a message.
              </p>
              <dl className="pt-4 border-t border-line flex flex-col gap-3 text-body-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-ink-2">Support Desk</dt>
                  <dd className="font-label text-ink">ops@escrow-ledger.example</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-ink-2">Response Window</dt>
                  <dd className="font-label text-ink">Within 1 business day</dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-7 rounded-xl bg-background border border-line p-8 md:p-10">
              {contactSubmitted ? (
                <div className="rounded-lg bg-surface-2 border border-line p-6 flex flex-col gap-3">
                  <span className="font-title text-title-md text-ink">
                    Inquiry logged for {contactName}
                  </span>
                  <p className="font-body text-body-md text-ink-2">
                    We sent confirmation to {contactEmail} regarding &ldquo;{contactTopic}&rdquo;.
                    Our escrow desk will reply within one business day.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setContactSubmitted(false);
                      setContactName('');
                      setContactEmail('');
                      setContactNote('');
                    }}
                    className="self-start font-label text-label-md text-ink hover:underline"
                  >
                    Send another inquiry
                  </button>
                </div>
              ) : (
                <form onSubmit={handleContactSubmit} className="flex flex-col gap-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1.5">
                      <span className="font-label text-label-sm text-ink">Full Name</span>
                      <input
                        type="text"
                        required
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="Julian Vance"
                        className="w-full rounded-md bg-surface border border-line px-3.5 py-2.5 text-body-md text-ink placeholder:text-ink-2 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="font-label text-label-sm text-ink">Work Email</span>
                      <input
                        type="email"
                        required
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder="name@company.com"
                        className="w-full rounded-md bg-surface border border-line px-3.5 py-2.5 text-body-md text-ink placeholder:text-ink-2 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                    </label>
                  </div>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-sm text-ink">Topic</span>
                    <select
                      value={contactTopic}
                      onChange={(e) => setContactTopic(e.target.value)}
                      className="w-full rounded-md bg-surface border border-line px-3.5 py-2.5 text-body-md text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    >
                      <option value="New Escrow Vault">New Escrow Vault</option>
                      <option value="Enterprise Payout Rails">Enterprise Payout Rails</option>
                      <option value="Arbitration & Dispute Policy">
                        Arbitration &amp; Dispute Policy
                      </option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-sm text-ink">Project or Volume</span>
                    <textarea
                      rows={3}
                      value={contactNote}
                      onChange={(e) => setContactNote(e.target.value)}
                      placeholder="Tell us about your upcoming escrow milestone..."
                      className="w-full rounded-md bg-surface border border-line px-3.5 py-2.5 text-body-md text-ink placeholder:text-ink-2 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </label>
                  <button
                    type="submit"
                    className="self-start rounded-full bg-primary text-on-primary px-6 py-2.5 font-label text-label-md hover:bg-inverse transition-colors duration-state-change"
                  >
                    Send Inquiry
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* 12. Complete Linea Footer */}
      <footer className="border-t border-line bg-background pt-14 pb-10">
        <div className="max-w-6xl mx-auto px-6 flex flex-col gap-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-5 flex flex-col gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-md bg-primary text-on-primary flex items-center justify-center font-headline text-label-md">
                  E
                </div>
                <span className="font-headline text-title-lg text-ink">Escrow</span>
              </div>
              <p className="font-body text-body-sm text-ink-2 max-w-sm leading-relaxed">
                Encrypted Ksh deposit custody, dual-party milestone verification, and transparent 1%
                flat settlement for independent creators and studios.
              </p>
            </div>

            <div className="md:col-span-2 flex flex-col gap-2.5 text-body-sm">
              <span className="font-label text-label-sm text-ink">Product</span>
              <button
                type="button"
                onClick={() => scrollToSection('features')}
                className="text-left text-ink-2 hover:text-ink transition-colors"
              >
                Features
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('settings')}
                className="text-left text-ink-2 hover:text-ink transition-colors"
              >
                Vault Settings
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('steps')}
                className="text-left text-ink-2 hover:text-ink transition-colors"
              >
                Setup Steps
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('reviews')}
                className="text-left text-ink-2 hover:text-ink transition-colors"
              >
                Reviews
              </button>
            </div>

            <div className="md:col-span-2 flex flex-col gap-2.5 text-body-sm">
              <span className="font-label text-label-sm text-ink">Workspace</span>
              <button
                type="button"
                onClick={() => navigate('escrows')}
                className="text-left text-ink-2 hover:text-ink transition-colors"
              >
                Escrows
              </button>
              <button
                type="button"
                onClick={() => navigate('overview')}
                className="text-left text-ink-2 hover:text-ink transition-colors"
              >
                Overview
              </button>
              <button
                type="button"
                onClick={() => navigate('activity')}
                className="text-left text-ink-2 hover:text-ink transition-colors"
              >
                Activity
              </button>
              <button
                type="button"
                onClick={() => navigate('fund-deposit')}
                className="text-left text-ink-2 hover:text-ink transition-colors"
              >
                Fund Deposit
              </button>
            </div>

            <div className="md:col-span-3 flex flex-col gap-2.5 text-body-sm">
              <span className="font-label text-label-sm text-ink">Support &amp; Legal</span>
              <button
                type="button"
                onClick={() => scrollToSection('faq')}
                className="text-left text-ink-2 hover:text-ink transition-colors"
              >
                FAQ
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('contact')}
                className="text-left text-ink-2 hover:text-ink transition-colors"
              >
                Contact Operations
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('terms')}
                className="text-left text-ink-2 hover:text-ink transition-colors"
              >
                Terms of Escrow
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('privacy')}
                className="text-left text-ink-2 hover:text-ink transition-colors"
              >
                Privacy Policy
              </button>
            </div>
          </div>

          <div className="pt-6 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-body-sm text-ink-2">
            <span>© 2026 Escrow. All rights reserved.</span>
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => setLegalModal('security')}
                className="hover:text-ink transition-colors"
              >
                256-Bit Custody Whitepaper
              </button>
              <button
                type="button"
                onClick={() => navigate('sign-in')}
                className="hover:text-ink transition-colors"
              >
                Sign In
              </button>
            </div>
          </div>
        </div>
      </footer>

      <Modal
        open={legalModal !== null}
        onClose={() => setLegalModal(null)}
        title={
          legalModal === 'terms'
            ? 'Terms of Escrow'
            : legalModal === 'privacy'
              ? 'Privacy & Data Custody'
              : '256-Bit Custody Architecture'
        }
      >
        <div className="flex flex-col gap-4">
          <p className="font-body text-body-md text-ink-2 leading-relaxed">
            {legalModal === 'terms'
              ? 'Escrow holds buyer deposits in isolated custody subject to the mutually selected 7, 14, or 30-day inspection window. A transparent 1.0% service fee is assessed at deposit creation.'
              : legalModal === 'privacy'
                ? 'Escrow retains transaction audit trails, milestone uploads, and payout rail descriptors strictly for verification, settlement compliance, and dispute resolution.'
                : 'Every vault uses 256-bit encrypted custody isolation, dual-signature release controls, and exportable SHA-256 timestamped verification logs.'}
          </p>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setLegalModal(null)}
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
