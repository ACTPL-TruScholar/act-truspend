import { signBytes, verifyBytes } from './keys.js';

const b64url = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

export function signJwt(header, payload, key) {
  const signingInput = `${b64url({ ...header, alg: 'EdDSA' })}.${b64url(payload)}`;
  const signature = signBytes(key, Buffer.from(signingInput, 'ascii'));
  return `${signingInput}.${signature.toString('base64url')}`;
}

export function decodeJwt(token) {
  const parts = token.split('.');
  if (parts.length !== 3 || parts.some((p) => !/^[A-Za-z0-9_-]*$/.test(p))) {
    throw new Error('Malformed JWT');
  }
  const [h, p, s] = parts;
  const header = parseObject(h);
  const payload = parseObject(p);
  return { header, payload, signingInput: `${h}.${p}`, signature: Buffer.from(s, 'base64url') };
}

function parseObject(segment) {
  const value = JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('JWT segment is not an object');
  return value;
}

/** Verifies an EdDSA signature. Returns the decoded token, or null if the signature or algorithm is invalid. */
export function verifyJwt(token, key) {
  let decoded;
  try {
    decoded = decodeJwt(token);
  } catch {
    return null;
  }
  if (decoded.header.alg !== 'EdDSA') return null;
  return verifyBytes(key, Buffer.from(decoded.signingInput, 'ascii'), decoded.signature) ? decoded : null;
}
