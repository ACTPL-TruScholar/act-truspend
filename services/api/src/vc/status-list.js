import { gunzipSync, gzipSync } from 'node:zlib';

/**
 * W3C Bitstring Status List helpers. 131,072 entries (16 KB) is the spec's minimum list size,
 * which gives herd privacy: fetching the list does not reveal which credential is being checked.
 * Bit 0 is the left-most bit of the first byte.
 */
export const STATUS_LIST_BITS = 131_072;

export const emptyBitstring = () => Buffer.alloc(STATUS_LIST_BITS / 8);

export function getBit(bits, index) {
  assertIndex(index);
  return ((bits[index >> 3] >> (7 - (index & 7))) & 1) === 1;
}

export function setBit(bits, index, value) {
  assertIndex(index);
  const mask = 1 << (7 - (index & 7));
  bits[index >> 3] = value ? bits[index >> 3] | mask : bits[index >> 3] & ~mask;
}

/** Multibase base64url ('u' prefix) of the GZIP-compressed bitstring, as `encodedList` requires. */
export const encodeList = (bits) => `u${gzipSync(bits).toString('base64url')}`;

export function decodeList(encoded) {
  if (!encoded.startsWith('u')) throw new Error('encodedList must be multibase base64url');
  return gunzipSync(Buffer.from(encoded.slice(1), 'base64url'), { maxOutputLength: STATUS_LIST_BITS / 8 });
}

function assertIndex(index) {
  if (!Number.isInteger(index) || index < 0 || index >= STATUS_LIST_BITS) throw new RangeError(`status index ${index} out of range`);
}
