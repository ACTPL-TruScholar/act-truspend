import { createHash } from 'node:crypto';

/**
 * Deterministic JSON: object keys sorted recursively, no whitespace, `undefined` members dropped.
 * Every hash anchored on DRUNIX is computed over this form so any participant can recompute it.
 */
export function canonicalJson(value) {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value).sort()) {
      const member = value[key];
      if (member !== undefined) out[key] = sortKeys(member);
    }
    return out;
  }
  return value;
}

export function sha256Hex(data) {
  return createHash('sha256').update(data).digest('hex');
}

export function sha256Base64Url(data) {
  return createHash('sha256').update(data).digest('base64url');
}

/** SHA-256 (hex) of the canonical JSON form of a record. */
export function hashRecord(value) {
  return sha256Hex(canonicalJson(value));
}
