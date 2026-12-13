import {
  SignJWT,
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  type JWK,
} from 'jose';
import { beforeAll, describe, expect, it } from 'vitest';
import { createTokenVerifier, type TokenVerifier } from '../src/lib/neon-auth.ts';

const ISSUER = 'https://auth.test.example';
const AUDIENCE = ISSUER;

let privateKey: Awaited<ReturnType<typeof generateKeyPair>>['privateKey'];
let verifier: TokenVerifier;

beforeAll(async () => {
  const pair = await generateKeyPair('EdDSA', { crv: 'Ed25519', extractable: true });
  privateKey = pair.privateKey;

  const jwk: JWK = await exportJWK(pair.publicKey);
  jwk.kid = 'test-key';
  jwk.alg = 'EdDSA';

  verifier = createTokenVerifier({
    keySet: createLocalJWKSet({ keys: [jwk] }),
    issuer: ISSUER,
    audience: AUDIENCE,
  });
});

function token(overrides: { issuer?: string; audience?: string; expiresIn?: string } = {}) {
  return new SignJWT({
    email: 'julian@example.com',
    emailVerified: true,
    name: 'Julian Vance',
  })
    .setProtectedHeader({ alg: 'EdDSA', kid: 'test-key' })
    .setSubject('auth-user-123')
    .setIssuer(overrides.issuer ?? ISSUER)
    .setAudience(overrides.audience ?? AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(overrides.expiresIn ?? '5m')
    .sign(privateKey);
}

describe('Managed Better Auth token verification', () => {
  it('accepts a valid EdDSA token and returns identity claims', async () => {
    const claims = await verifier.verify(await token());

    expect(claims).toMatchObject({
      userId: 'auth-user-123',
      email: 'julian@example.com',
      emailVerified: true,
      name: 'Julian Vance',
    });
    expect(claims.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('rejects a token with a tampered signature', async () => {
    const valid = await token();
    const [header, payload, signature] = valid.split('.');
    const tampered = `${header}.${payload}.${signature!.slice(0, -2)}aa`;

    await expect(verifier.verify(tampered)).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHENTICATED',
    });
  });

  it('rejects an expired token', async () => {
    await expect(verifier.verify(await token({ expiresIn: '-1m' }))).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHENTICATED',
    });
  });

  it('rejects a token from the wrong issuer or audience', async () => {
    await expect(
      verifier.verify(await token({ issuer: 'https://evil.example' })),
    ).rejects.toMatchObject({ status: 401 });
    await expect(
      verifier.verify(await token({ audience: 'https://evil.example' })),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('rejects an HS256 token even if it uses the public key material', async () => {
    const symmetric = new TextEncoder().encode('attacker-controlled-secret');
    const forged = await new SignJWT({ email: 'julian@example.com', emailVerified: true })
      .setProtectedHeader({ alg: 'HS256', kid: 'test-key' })
      .setSubject('auth-user-123')
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(symmetric);

    await expect(verifier.verify(forged)).rejects.toMatchObject({ status: 401 });
  });

  it('rejects a valid token whose email is not verified', async () => {
    const unverified = await new SignJWT({
      email: 'julian@example.com',
      emailVerified: false,
    })
      .setProtectedHeader({ alg: 'EdDSA', kid: 'test-key' })
      .setSubject('auth-user-123')
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setExpirationTime('5m')
      .sign(privateKey);

    await expect(verifier.verify(unverified)).rejects.toMatchObject({
      status: 403,
      code: 'EMAIL_NOT_VERIFIED',
    });
  });
});
