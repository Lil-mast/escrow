process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://test:test@127.0.0.1:5432/escrow_test';
process.env.NEON_AUTH_BASE_URL ??= 'https://auth.example.test/neondb/auth';
process.env.NEON_AUTH_JWKS_URL ??= 'https://auth.example.test/neondb/auth/.well-known/jwks.json';
process.env.LOG_LEVEL = 'silent';
