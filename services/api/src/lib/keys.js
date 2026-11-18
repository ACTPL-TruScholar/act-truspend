import { createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify } from 'node:crypto';
import { sha256Base64Url } from './canonical.js';

export function generateEd25519() {
  const { privateKey } = generateKeyPairSync('ed25519');
  const jwk = privateKey.export({ format: 'jwk' });
  if (!jwk.x || !jwk.d) throw new Error('Ed25519 key export failed');
  return { kty: 'OKP', crv: 'Ed25519', x: jwk.x, d: jwk.d };
}

export function toPublicJwk(jwk) {
  return { kty: 'OKP', crv: 'Ed25519', x: jwk.x };
}

export function isEd25519PublicJwk(value) {
  if (value === null || typeof value !== 'object') return false;
  const jwk = value;
  return jwk.kty === 'OKP' && jwk.crv === 'Ed25519' && typeof jwk.x === 'string' && /^[A-Za-z0-9_-]{43}$/.test(jwk.x);
}

export function signBytes(privateJwk, data) {
  return sign(null, data, createPrivateKey({ key: { ...privateJwk }, format: 'jwk' }));
}

export function verifyBytes(publicJwk, data, signature) {
  try {
    const key = createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: publicJwk.x }, format: 'jwk' });
    return verify(null, data, key, signature);
  } catch {
    return false;
  }
}

/** RFC 7638 JWK thumbprint (SHA-256, base64url). */
export function jwkThumbprint(jwk) {
  return sha256Base64Url(`{"crv":"${jwk.crv}","kty":"${jwk.kty}","x":"${jwk.x}"}`);
}

/** did:jwk identifier for a public key — used for student wallet (holder) DIDs. */
export function didJwk(jwk) {
  return `did:jwk:${Buffer.from(JSON.stringify(toPublicJwk(jwk))).toString('base64url')}`;
}
