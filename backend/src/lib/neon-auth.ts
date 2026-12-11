import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { config } from '../config.js';
import { ApiError } from './http.js';

export interface AuthClaims {
  userId: string;
  email: string;
  emailVerified: boolean;
  name: string | null;
  expiresAt: Date;
}

export interface TokenVerifier {
  verify(token: string): Promise<AuthClaims>;
}

interface VerifierOptions {
  keySet: JWTVerifyGetKey;
  issuer: string;
  audience: string;
}

const ALGORITHMS = ['EdDSA'] as const;

function unauthorized(): ApiError {
  return new ApiError(
    401,
    'UNAUTHENTICATED',
    'Your session is invalid or has expired. Sign in again.',
  );
}

/**
 * Creates a verifier for Managed Better Auth JWTs.
 *
 * The JWKS key set is injected so tests can use a local key and production can
 * use the rotated remote key set. Only EdDSA is accepted: accepting a symmetric
 * algorithm here would allow a public key to be used as an HMAC secret.
 */
export function createTokenVerifier(options: VerifierOptions): TokenVerifier {
  return {
    async verify(token: string): Promise<AuthClaims> {
      let payload;
      try {
        const result = await jwtVerify(token, options.keySet, {
          issuer: options.issuer,
          audience: options.audience,
          algorithms: [...ALGORITHMS],
          clockTolerance: 5,
        });
        payload = result.payload;
      } catch {
        throw unauthorized();
      }

      const userId = typeof payload.sub === 'string' ? payload.sub : null;
      const email = typeof payload.email === 'string' ? payload.email : null;
      const emailVerified = payload.emailVerified === true;
      const expiresAt = typeof payload.exp === 'number' ? new Date(payload.exp * 1000) : null;

      if (!userId || !email || !expiresAt || Number.isNaN(expiresAt.getTime())) {
        throw unauthorized();
      }

      if (!emailVerified) {
        throw new ApiError(
          403,
          'EMAIL_NOT_VERIFIED',
          'Verify your email address before using the API.',
        );
      }

      return {
        userId,
        email: email.trim().toLowerCase(),
        emailVerified,
        name: typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim() : null,
        expiresAt,
      };
    },
  };
}

let defaultVerifier: TokenVerifier | null = null;

export function getTokenVerifier(): TokenVerifier {
  if (!defaultVerifier) {
    defaultVerifier = createTokenVerifier({
      keySet: createRemoteJWKSet(new URL(config.neonAuth.jwksUrl)),
      issuer: config.neonAuth.issuer,
      audience: config.neonAuth.audience,
    });
  }
  return defaultVerifier;
}

export function extractBearerToken(header: string | undefined): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  const token = match?.[1]?.trim();
  return token ? token : null;
}
