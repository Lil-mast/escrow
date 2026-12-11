import 'dotenv/config';
import { z } from 'zod';

const booleanString = z
  .enum(['true', 'false', '1', '0'])
  .optional()
  .transform((value) => (value === undefined ? undefined : value === 'true' || value === '1'));

const urlString = z.string().url();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DATABASE_URL_UNPOOLED: z.string().optional(),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),

  // Neon Auth (Managed Better Auth). The base URL ends with /<database>/auth.
  NEON_AUTH_BASE_URL: urlString,
  NEON_AUTH_JWKS_URL: urlString.optional(),
  NEON_AUTH_ISSUER: urlString.optional(),
  NEON_AUTH_AUDIENCE: urlString.optional(),
  AUTH_PROXY_TIMEOUT_MS: z.coerce.number().int().positive().default(15_000),

  // Serve the built SPA from Express. Enabled by default in production.
  SERVE_STATIC: booleanString,
  STATIC_DIR: z.string().optional(),

  TRUST_PROXY: booleanString,
  LOG_LEVEL: z.string().default('info'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:');
  for (const issue of parsed.error.issues) {
    console.error(`  ${issue.path.join('.') || '(root)'}: ${issue.message}`);
  }
  process.exit(1);
}

const env = parsed.data;

// Better Auth signs JWTs with the auth service origin as both issuer and audience.
const authOrigin = new URL(env.NEON_AUTH_BASE_URL).origin;

export const config = Object.freeze({
  nodeEnv: env.NODE_ENV,
  isProduction: env.NODE_ENV === 'production',
  isTest: env.NODE_ENV === 'test',
  port: env.PORT,
  databaseUrl: env.DATABASE_URL,
  databaseUrlUnpooled: env.DATABASE_URL_UNPOOLED ?? env.DATABASE_URL,
  corsOrigins: env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  neonAuth: {
    baseUrl: env.NEON_AUTH_BASE_URL.replace(/\/+$/, ''),
    jwksUrl:
      env.NEON_AUTH_JWKS_URL ??
      `${env.NEON_AUTH_BASE_URL.replace(/\/+$/, '')}/.well-known/jwks.json`,
    issuer: env.NEON_AUTH_ISSUER ?? authOrigin,
    audience: env.NEON_AUTH_AUDIENCE ?? authOrigin,
    proxyTimeoutMs: env.AUTH_PROXY_TIMEOUT_MS,
  },
  serveStatic: env.SERVE_STATIC ?? env.NODE_ENV === 'production',
  staticDir: env.STATIC_DIR,
  trustProxy: env.TRUST_PROXY ?? false,
  logLevel: env.LOG_LEVEL,
  rateLimit: {
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX,
    authMax: env.AUTH_RATE_LIMIT_MAX,
  },
});

export type Config = typeof config;
