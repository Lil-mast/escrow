import { pool, withTransaction } from './pool.js';
import { hashPassword } from '../lib/password.js';

const DEMO_PASSWORD = 'EscrowDemo!2026';

interface SeedUser {
  email: string;
  name: string;
  roleTitle: string;
  accountId: string;
  avatarUrl: string | null;
  trustLevel: string;
}

const USERS: Record<string, SeedUser> = {
  julian: {
    email: 'julian@vance-creative.com',
    name: 'Julian Vance',
    roleTitle: 'Verified Creator & Escrow Member',
    accountId: 'TV-99482-JV',
    avatarUrl: '/src/assets/images/avatar_julian_1796637066246.jpg',
    trustLevel: 'Level 3 Verified Identity',
  },
  marcus: {
    email: 'marcus@northstar.studio',
    name: 'Marcus Chen',
    roleTitle: 'Procurement Lead',
    accountId: 'TV-10293-MC',
    avatarUrl: null,
    trustLevel: 'Level 2 Verified Identity',
  },
  amara: {
    email: 'amara@lagosforge.co',
    name: 'Amara Okafor',
    roleTitle: 'Founder',
    accountId: 'TV-33871-AO',
    avatarUrl: null,
    trustLevel: 'Level 3 Verified Identity',
  },
  daniel: {
    email: 'daniel@kineticlabs.io',
    name: 'Daniel Kim',
    roleTitle: 'Operations Director',
    accountId: 'TV-55210-DK',
    avatarUrl: null,
    trustLevel: 'Level 2 Verified Identity',
  },
};

interface SeedMilestone {
  title: string;
  subtitle: string | null;
  amountCents: number;
  status: 'pending' | 'submitted' | 'verified' | 'released';
}

interface SeedEscrow {
  code: string;
  title: string;
  detailTitle: string;
  buyer: keyof typeof USERS;
  amountCents: number;
  status: 'locked' | 'completed' | 'disputed';
  subStatusLabel: string;
  progressPercent: number;
  inspectionWindowDays: 7 | 14 | 30;
  depositType: string;
  heroImageUrl: string | null;
  notes: string | null;
  createdDaysAgo: number;
  milestones: SeedMilestone[];
}

const ESCROWS: SeedEscrow[] = [
  {
    code: 'TV-8842',
    title: 'Custom Brand Identity Package',
    detailTitle: 'Custom Brand Identity & Design System',
    buyer: 'marcus',
    amountCents: 450_000,
    status: 'locked',
    subStatusLabel: 'Funded',
    progressPercent: 75,
    inspectionWindowDays: 14,
    depositType: 'Encrypted Ksh Escrow',
    heroImageUrl: '/src/assets/images/escrow_brand_identity.jpg',
    notes: 'Two revision rounds included. Final files delivered in Figma and SVG.',
    createdDaysAgo: 42,
    milestones: [
      { title: 'Discovery & Brand Strategy', subtitle: 'Workshop and positioning', amountCents: 150_000, status: 'verified' },
      { title: 'Visual Identity System', subtitle: 'Logo, palette, and type', amountCents: 200_000, status: 'verified' },
      { title: 'Brand Guidelines', subtitle: 'Usage rules and assets', amountCents: 100_000, status: 'submitted' },
    ],
  },
  {
    code: 'TV-9120',
    title: 'Motion Reel & Sound Design',
    detailTitle: 'Launch Film: Motion Reel & Sound Design',
    buyer: 'amara',
    amountCents: 275_000,
    status: 'locked',
    subStatusLabel: 'In Progress',
    progressPercent: 40,
    inspectionWindowDays: 7,
    depositType: 'Encrypted Ksh Escrow',
    heroImageUrl: '/src/assets/images/escrow_motion_reel.jpg',
    notes: '45-second launch film with licensed soundtrack.',
    createdDaysAgo: 23,
    milestones: [
      { title: 'Storyboard & Animatic', subtitle: 'Approved shot list', amountCents: 95_000, status: 'verified' },
      { title: 'Final Render', subtitle: '4K master and social cuts', amountCents: 180_000, status: 'pending' },
    ],
  },
  {
    code: 'TV-7743',
    title: 'Product Landing Page Sprint',
    detailTitle: 'Conversion Landing Page: Two-Week Sprint',
    buyer: 'daniel',
    amountCents: 180_000,
    status: 'locked',
    subStatusLabel: 'Awaiting Delivery',
    progressPercent: 15,
    inspectionWindowDays: 30,
    depositType: 'Encrypted Ksh Escrow',
    heroImageUrl: '/src/assets/images/escrow_landing_page.jpg',
    notes: 'Responsive page with analytics events.',
    createdDaysAgo: 9,
    milestones: [
      { title: 'Wireframes', subtitle: 'Desktop and mobile', amountCents: 60_000, status: 'verified' },
      { title: 'Build & Handoff', subtitle: 'Production deployment', amountCents: 120_000, status: 'pending' },
    ],
  },
  {
    code: 'TV-6510',
    title: 'Investor Deck Refresh',
    detailTitle: 'Seed Round Investor Deck Refresh',
    buyer: 'marcus',
    amountCents: 320_000,
    status: 'completed',
    subStatusLabel: 'Settled',
    progressPercent: 100,
    inspectionWindowDays: 7,
    depositType: 'Encrypted Ksh Escrow',
    heroImageUrl: '/src/assets/images/escrow_investor_deck.jpg',
    notes: 'Delivered ahead of the November partner meeting.',
    createdDaysAgo: 96,
    milestones: [
      { title: 'Narrative & Structure', subtitle: 'Storyline and outline', amountCents: 120_000, status: 'released' },
      { title: 'Design & Delivery', subtitle: 'Final deck and appendix', amountCents: 200_000, status: 'released' },
    ],
  },
  {
    code: 'TV-5331',
    title: 'Campaign Photography',
    detailTitle: 'Holiday Campaign Photography',
    buyer: 'amara',
    amountCents: 240_000,
    status: 'disputed',
    subStatusLabel: 'Under Review',
    progressPercent: 60,
    inspectionWindowDays: 14,
    depositType: 'Encrypted Ksh Escrow',
    heroImageUrl: '/src/assets/images/escrow_photography.jpg',
    notes: 'Usage rights and retouching scope under review.',
    createdDaysAgo: 64,
    milestones: [
      { title: 'Studio Shoot', subtitle: 'Two-day production', amountCents: 140_000, status: 'verified' },
      { title: 'Retouching & License', subtitle: 'Final selects and rights', amountCents: 100_000, status: 'submitted' },
    ],
  },
];

function daysBetween(fromDaysAgo: number, offsetDays: number): number {
  return Math.max(0, fromDaysAgo - offsetDays);
}

async function main(): Promise<void> {
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  await withTransaction(async (client) => {
    const userIds = new Map<keyof typeof USERS, string>();

    for (const [key, user] of Object.entries(USERS) as [keyof typeof USERS, SeedUser][]) {
      const existing = await client.query('SELECT id FROM users WHERE lower(email) = lower($1)', [
        user.email,
      ]);
      if (existing.rowCount && existing.rowCount > 0) {
        userIds.set(key, existing.rows[0]!.id);
        continue;
      }

      const inserted = await client.query(
        `INSERT INTO users (email, password_hash, name, role_title, account_id, avatar_url, trust_level)
         VALUES (lower($1), $2, $3, $4, $5, $6, $7)
         RETURNING id`,
        [
          user.email,
          passwordHash,
          user.name,
          user.roleTitle,
          user.accountId,
          user.avatarUrl,
          user.trustLevel,
        ],
      );
      userIds.set(key, inserted.rows[0]!.id);
    }

    const julianId = userIds.get('julian')!;

    for (const seed of ESCROWS) {
      const existing = await client.query('SELECT id FROM escrows WHERE transaction_code = $1', [
        seed.code,
      ]);
      if (existing.rowCount && existing.rowCount > 0) continue;

      const buyerId = userIds.get(seed.buyer)!;
      const buyerName = USERS[seed.buyer]!.name;
      const creatorName = USERS.julian!.name;

      const escrow = await client.query(
        `INSERT INTO escrows (
           transaction_code, title, detail_title, buyer_id, buyer_name, creator_id,
           amount_cents, currency, fee_bps, status, sub_status_label, progress_percent,
           milestones_count, deposit_type, inspection_window_days, settlement_rail,
           delivery_label, hero_image_url, notes, created_at, updated_at
         ) VALUES (
           $1, $2, $3, $4, $5, $6,
           $7, 'KES', 100, $8, $9, $10,
           $11, $12, $13, 'Verified Banking Partner',
           '1% fee included', $14, $15,
           now() - make_interval(days => $16), now() - make_interval(days => $17)
         )
         RETURNING id`,
        [
          seed.code,
          seed.title,
          seed.detailTitle,
          buyerId,
          buyerName,
          julianId,
          seed.amountCents,
          seed.status,
          seed.subStatusLabel,
          seed.progressPercent,
          seed.milestones.length,
          seed.depositType,
          seed.inspectionWindowDays,
          seed.heroImageUrl,
          seed.notes,
          seed.createdDaysAgo,
          daysBetween(seed.createdDaysAgo, seed.status === 'locked' ? 2 : 5),
        ],
      );
      const escrowId = escrow.rows[0]!.id as string;

      await client.query(
        `INSERT INTO escrow_members (escrow_id, user_id, role)
         VALUES ($1, $2, 'creator'), ($1, $3, 'buyer')`,
        [escrowId, julianId, buyerId],
      );

      for (const [index, milestone] of seed.milestones.entries()) {
        await client.query(
          `INSERT INTO milestones (escrow_id, position, title, subtitle, amount_cents, status, due_at, verified_at)
           VALUES ($1, $2, $3, $4, $5, $6,
                   now() - make_interval(days => $7),
                   CASE WHEN $6 IN ('verified', 'released') THEN now() - make_interval(days => 3) ELSE NULL END)`,
          [
            escrowId,
            index + 1,
            milestone.title,
            milestone.subtitle,
            milestone.amountCents,
            milestone.status,
            daysBetween(seed.createdDaysAgo, 10 + index * 4),
          ],
        );
      }

      const eventCreatedAt = `now() - make_interval(days => ${seed.createdDaysAgo})`;
      await client.query(
        `INSERT INTO escrow_events (escrow_id, actor_user_id, type, actor_label, description, tone, created_at)
         VALUES ($1, $2, 'escrow_locked', $3, $4, 'primary', ${eventCreatedAt})`,
        [
          escrowId,
          buyerId,
          `${buyerName} funded the vault`,
          `${buyerName} locked Ksh ${(seed.amountCents / 100).toLocaleString('en-KE', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })} in encrypted custody`,
        ],
      );

      if (seed.status === 'completed') {
        await client.query(
          `INSERT INTO escrow_events (escrow_id, actor_user_id, type, actor_label, description, tone, created_at)
           VALUES
             ($1, $3, 'delivery_verified', $4, 'Mutual delivery inspection confirmed', 'success', now() - make_interval(days => 12)),
             ($1, $2, 'funds_released', $5, 'Funds released to the creator payout account', 'success', now() - make_interval(days => 10))`,
          [escrowId, buyerId, julianId, `${buyerName} verified`, `${buyerName} released funds`],
        );
      } else if (seed.status === 'disputed') {
        await client.query(
          `INSERT INTO escrow_events (escrow_id, actor_user_id, type, actor_label, description, tone)
           VALUES ($1, $2, 'dispute_opened', $3, 'Dispute opened. Vault frozen pending review.', 'danger')`,
          [escrowId, buyerId, `${buyerName} opened a dispute`],
        );
      } else {
        await client.query(
          `INSERT INTO escrow_events (escrow_id, actor_user_id, type, actor_label, description, tone)
           VALUES ($1, $2, 'terms_accepted', $3, 'Both parties accepted the escrow terms', 'tertiary')`,
          [escrowId, julianId, `${creatorName} accepted terms`],
        );
      }

      const activityMessage =
        seed.status === 'completed'
          ? `${buyerName} released Ksh ${(seed.amountCents / 100).toLocaleString('en-KE', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })} for ${seed.title}`
          : seed.status === 'disputed'
            ? `${buyerName} opened a dispute on ${seed.title}`
            : `${buyerName} locked Ksh ${(seed.amountCents / 100).toLocaleString('en-KE', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })} in encrypted deposit for ${seed.title}`;

      await client.query(
        `INSERT INTO activity_log (user_id, escrow_id, message, created_at)
         SELECT m.user_id, $1, $2, now() - make_interval(days => $3)
           FROM escrow_members m
          WHERE m.escrow_id = $1`,
        [escrowId, activityMessage, daysBetween(seed.createdDaysAgo, seed.status === 'locked' ? 1 : 4)],
      );
    }

    const hasPayout = await client.query('SELECT 1 FROM payout_methods WHERE user_id = $1 LIMIT 1', [
      julianId,
    ]);
    if (hasPayout.rowCount === 0) {
      await client.query(
        `INSERT INTO payout_methods (user_id, type, label, details)
         VALUES
           ($1, 'bank', 'Chase Bank Checking', 'Ending in ••4821'),
           ($1, 'wise', 'Wise Business', 'julian@vance-creative.com')`,
        [julianId],
      );
    }

    const hasAlerts = await client.query('SELECT 1 FROM alerts WHERE user_id = $1 LIMIT 1', [julianId]);
    if (hasAlerts.rowCount === 0) {
      await client.query(
        `INSERT INTO alerts (user_id, title, description, target_screen, read_at)
         VALUES
           ($1, 'Delivery verification due', '3 active escrow vaults require mutual confirmation.', 'activity', NULL),
           ($1, 'New escrow funded', 'Amara Okafor funded TV-9120 for Ksh 2,750.00.', 'vaults', NULL),
           ($1, 'Payout method verified', 'Your Chase Bank Checking account is ready for settlements.', 'account', now() - interval '2 days')`,
        [julianId],
      );
    }
  });

  console.log('seed complete');
  console.log(`demo login: ${USERS.julian!.email} / ${DEMO_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error('seed failed');
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
