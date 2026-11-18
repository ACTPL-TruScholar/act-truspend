import { randomBytes } from 'node:crypto';
import { sha256Base64Url } from '../lib/canonical.js';
import { signJwt } from '../lib/jws.js';

export function createDisclosure(name, value) {
  const salt = randomBytes(16).toString('base64url');
  const encoded = Buffer.from(JSON.stringify([salt, name, value])).toString('base64url');
  return { encoded, digest: sha256Base64Url(encoded), salt, name, value };
}

export function decodeDisclosure(encoded) {
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) throw new Error('Disclosure is not base64url');
  const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  if (!Array.isArray(parsed) || parsed.length !== 3 || typeof parsed[0] !== 'string' || typeof parsed[1] !== 'string') {
    throw new Error('Disclosure must be [salt, name, value]');
  }
  const name = parsed[1];
  if (name === '_sd' || name === '...') throw new Error('Disclosure uses a reserved claim name');
  return { encoded, digest: sha256Base64Url(encoded), salt: parsed[0], name, value: parsed[2] };
}

export function splitSdJwt(serialised) {
  const parts = serialised.split('~');
  if (parts.length < 2) throw new Error('Not an SD-JWT: missing "~" separator');
  const disclosures = parts.slice(1, -1);
  if (disclosures.some((d) => d === '')) throw new Error('SD-JWT contains an empty disclosure');
  const last = parts[parts.length - 1];
  return { jwt: parts[0], disclosures, kbJwt: last === '' ? null : last };
}

/** Digest the key-binding JWT commits to: the issuer JWT plus the presented disclosures. */
export function sdHash(jwt, disclosures) {
  return sha256Base64Url(`${jwt}~${disclosures.map((d) => `${d}~`).join('')}`);
}

/**
 * Issues an SD-JWT VC. Every claim in `selectiveClaims` becomes a disclosure; their digests go
 * into `credentialSubject._sd` together with decoy digests, so the number of hidden claims is
 * not revealed either.
 */
export function issueSdJwtVc(options) {
  const disclosures = Object.entries(options.selectiveClaims).map(([name, value]) => createDisclosure(name, value));
  const decoys = Array.from({ length: options.decoys ?? 3 }, () => sha256Base64Url(randomBytes(32)));
  const payload = {
    ...options.payload,
    credentialSubject: { ...options.payload.credentialSubject, _sd: [...disclosures.map((d) => d.digest), ...decoys].sort() },
    _sd_alg: 'sha-256',
  };
  const jwt = signJwt({ typ: 'vc+sd-jwt', kid: options.kid }, payload, options.issuerKey);
  return `${jwt}~${disclosures.map((d) => `${d.encoded}~`).join('')}`;
}

/** Holder side: keep only the chosen disclosures and append a key-binding JWT for this verifier. */
export function presentSdJwt(issued, discloseNames, holderKey, binding) {
  const { jwt, disclosures } = splitSdJwt(issued);
  const wanted = new Set(discloseNames);
  const chosen = disclosures.filter((d) => wanted.has(decodeDisclosure(d).name));
  const kbJwt = signJwt(
    { typ: 'kb+jwt' },
    { iat: binding.issuedAt, aud: binding.audience, nonce: binding.nonce, sd_hash: sdHash(jwt, chosen) },
    holderKey,
  );
  return `${jwt}~${chosen.map((d) => `${d}~`).join('')}${kbJwt}`;
}
