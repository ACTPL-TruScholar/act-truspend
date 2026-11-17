import { randomBytes } from 'node:crypto';

// Crockford base32: no I, L, O or U, so IDs are easy to read aloud and type.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function randomCode(length) {
  let out = '';
  for (const byte of randomBytes(length)) out += ALPHABET[byte & 31];
  return out;
}

export const newId = (prefix, length = 8) => `${prefix}-${randomCode(length)}`;
