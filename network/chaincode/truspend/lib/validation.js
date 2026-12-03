'use strict';

const { LedgerError } = require('./errors');

// Field formats from docs/drunix-ledger.md ("Amounts and identifiers").
const ID = /^[A-Za-z0-9_-]{3,64}$/;
const HASH = /^[a-f0-9]{64}$/;
// W3C DID syntax: did:<method>:<method-specific-id>
const DID = /^did:[a-z0-9]+:(?:[A-Za-z0-9._-]|%[0-9A-Fa-f]{2})*(?::(?:[A-Za-z0-9._-]|%[0-9A-Fa-f]{2})*)*(?:[A-Za-z0-9._-]|%[0-9A-Fa-f]{2})$/;
const CATEGORY = /^[A-Z_]{2,40}$/;
const REASON_CODE = /^[A-Z_]{2,60}$/;
const REVIEWER_REF = /^[A-Za-z0-9:_-]{1,128}$/;
// Exactly what JavaScript's toISOString() produces, so every implementation stores identical strings.
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const JWK_X = /^[A-Za-z0-9_-]{43}$/;
// BLS12-381 G2 public key as a Multikey (multicodec 0xeb01, base58btc): signs bbs-2023 (BBS+) credentials.
const BBS_PUBLIC_KEY = /^zUC7[1-9A-HJ-NP-Za-km-z]{120,140}$/;
const MAX_PAISE = 1_000_000_000_000;

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Each validator returns null when the value is valid, or a message describing the problem.
const validators = {
    id: (v) => (typeof v === 'string' && ID.test(v) ? null : 'must match ^[A-Za-z0-9_-]{3,64}$'),
    hash: (v) => (typeof v === 'string' && HASH.test(v) ? null : 'must be a lowercase hex SHA-256'),
    did: (v) => (typeof v === 'string' && v.length <= 200 && DID.test(v) ? null : 'must be a DID (did:<method>:<id>, max 200 characters)'),
    text: (v) => (typeof v === 'string' && v.length >= 1 && v.length <= 200 ? null : 'must be 1-200 characters'),
    paise: (v) => (Number.isSafeInteger(v) && v >= 1 && v <= MAX_PAISE ? null : `must be an integer from 1 to ${MAX_PAISE}`),
    currency: (v) => (v === 'INR' ? null : 'must be "INR"'),
    timestamp: (v) =>
        typeof v === 'string' && TIMESTAMP.test(v) && new Date(v).toISOString() === v ? null : 'must be an RFC 3339 UTC timestamp like 2026-10-05T10:30:00.000Z',
    category: (v) => (typeof v === 'string' && CATEGORY.test(v) ? null : 'must match ^[A-Z_]{2,40}$'),
    reviewerRef: (v) => (typeof v === 'string' && REVIEWER_REF.test(v) ? null : 'must match ^[A-Za-z0-9:_-]{1,128}$'),
    consentVersion: (v) => (Number.isSafeInteger(v) && v >= 1 ? null : 'must be a positive integer'),
    riskScore: (v) => (v === null || (Number.isSafeInteger(v) && v >= 0 && v <= 100) ? null : 'must be null or an integer from 0 to 100'),
    reasonCodes: (v) =>
        Array.isArray(v) && v.length <= 20 && v.every((c) => typeof c === 'string' && REASON_CODE.test(c))
            ? null
            : 'must be an array of at most 20 codes matching ^[A-Z_]{2,60}$',
    publicKeyJwk: (v) => {
        if (!isPlainObject(v)) return 'must be an object';
        const keys = Object.keys(v).sort().join(',');
        if (keys !== 'crv,kty,x') return 'must have exactly kty, crv and x';
        return v.kty === 'OKP' && v.crv === 'Ed25519' && typeof v.x === 'string' && JWK_X.test(v.x) ? null : 'must be an Ed25519 public JWK';
    },
    bbsPublicKey: (v) =>
        v === null || (typeof v === 'string' && BBS_PUBLIC_KEY.test(v)) ? null : 'must be null or a BLS12-381 G2 Multikey (zUC7…)',
    // Outcome of the beneficiary's Aadhaar offline verification (OVSE): a method, a provider and a hash, never Aadhaar data.
    identityCheck: (v) => {
        if (!isPlainObject(v)) return 'must be an object';
        if (Object.keys(v).sort().join(',') !== 'method,provider,resultHash,verifiedAt') return 'must have exactly method, provider, resultHash and verifiedAt';
        if (v.method !== 'AADHAAR_OVSE') return 'method must be "AADHAAR_OVSE"';
        if (v.provider !== 'SIMULATED' && v.provider !== 'UIDAI') return 'provider must be "SIMULATED" or "UIDAI"';
        if (typeof v.resultHash !== 'string' || !HASH.test(v.resultHash)) return 'resultHash must be a lowercase hex SHA-256';
        return typeof v.verifiedAt === 'string' && TIMESTAMP.test(v.verifiedAt) && new Date(v.verifiedAt).toISOString() === v.verifiedAt
            ? null
            : 'verifiedAt must be an RFC 3339 UTC timestamp';
    },
    oneOf: (allowed) => (v) => (allowed.includes(v) ? null : `must be one of ${allowed.join(', ')}`),
};

/**
 * Parses a JSON input string and checks it against a field specification.
 * Every field in the spec is required (nullable fields must be sent as null) and unknown fields are rejected.
 *
 * @param {string} raw JSON text
 * @param {Record<string, (value: unknown) => string|null>} spec
 * @returns {Record<string, unknown>}
 */
function parseInput(raw, spec) {
    if (typeof raw !== 'string') throw new LedgerError('INVALID_ARGUMENT', 'input must be a JSON string');
    let input;
    try {
        input = JSON.parse(raw);
    } catch {
        throw new LedgerError('INVALID_ARGUMENT', 'input is not valid JSON');
    }
    if (!isPlainObject(input)) throw new LedgerError('INVALID_ARGUMENT', 'input must be a JSON object');
    for (const key of Object.keys(input)) {
        if (!Object.prototype.hasOwnProperty.call(spec, key)) throw new LedgerError('INVALID_ARGUMENT', `unknown field ${key}`);
    }
    for (const [key, validate] of Object.entries(spec)) {
        if (!Object.prototype.hasOwnProperty.call(input, key)) throw new LedgerError('INVALID_ARGUMENT', `${key} is required`);
        const problem = validate(input[key]);
        if (problem) throw new LedgerError('INVALID_ARGUMENT', `${key} ${problem}`);
    }
    return input;
}

/** Validates a plain-string query argument. */
function checkArg(value, validate, name) {
    const problem = validate(value);
    if (problem) throw new LedgerError('INVALID_ARGUMENT', `${name} ${problem}`);
    return value;
}

module.exports = { validators, parseInput, checkArg };
