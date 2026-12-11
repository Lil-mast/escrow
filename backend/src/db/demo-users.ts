/**
 * Demo identities shared by the domain seed and the Neon Auth seed.
 *
 * Never run the auth seed against production. Delete or rotate these accounts
 * before exposing the app to real users.
 */
export const DEMO_PASSWORD = 'EscrowDemo!2026';

export const DEMO_AUTH_USERS = [
  { email: 'julian@vance-creative.com', name: 'Julian Vance' },
  { email: 'marcus@northstar.studio', name: 'Marcus Chen' },
  { email: 'amara@lagosforge.co', name: 'Amara Okafor' },
  { email: 'daniel@kineticlabs.io', name: 'Daniel Kim' },
] as const;
