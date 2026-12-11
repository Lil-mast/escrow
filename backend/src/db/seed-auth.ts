import pg from 'pg';
import { config } from '../config.js';
import { DEMO_AUTH_USERS, DEMO_PASSWORD } from './demo-users.js';

interface AuthUserRow {
  id: string;
  email: string;
}

async function signUp(email: string, name: string): Promise<void> {
  const response = await fetch(`${config.neonAuth.baseUrl}/sign-up/email`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: config.corsOrigins[0] ?? 'http://localhost:3000',
    },
    body: JSON.stringify({ email, name, password: DEMO_PASSWORD }),
  });

  if (response.ok) {
    console.log(`created auth user ${email}`);
    return;
  }

  const body = await response.text();
  if (response.status === 422 || response.status === 409) {
    console.log(`auth user already exists ${email}`);
    return;
  }

  throw new Error(`Neon Auth sign-up failed for ${email}: ${response.status} ${body}`);
}

async function main(): Promise<void> {
  const client = new pg.Client({ connectionString: config.databaseUrlUnpooled });
  await client.connect();

  try {
    for (const user of DEMO_AUTH_USERS) {
      await signUp(user.email, user.name);

      const authUser = await client.query<AuthUserRow>(
        'SELECT id, email FROM neon_auth."user" WHERE lower(email) = lower($1) LIMIT 1',
        [user.email],
      );
      const row = authUser.rows[0];
      if (!row) {
        throw new Error(`Neon Auth did not return a user for ${user.email}`);
      }

      // The shared Neon mailer is rate limited. Demo accounts are marked
      // verified so the seeded escrow history is immediately usable.
      await client.query(
        'UPDATE neon_auth."user" SET "emailVerified" = true, "updatedAt" = now() WHERE id = $1',
        [row.id],
      );

      const linked = await client.query(
        'UPDATE users SET auth_user_id = $1 WHERE lower(email) = lower($2)',
        [row.id, user.email],
      );

      if (!linked.rowCount) {
        console.warn(
          `no local user for ${user.email}; run db:seed before db:seed:auth to link demo escrows`,
        );
      }
    }

    console.log('auth seed complete');
    console.log(`demo login: ${DEMO_AUTH_USERS[0].email} / ${DEMO_PASSWORD}`);
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error('auth seed failed');
  console.error(error);
  process.exitCode = 1;
});
