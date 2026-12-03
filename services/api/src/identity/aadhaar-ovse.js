import { randomInt } from 'node:crypto';
import { hashRecord, sha256Hex } from '../lib/canonical.js';
import { signJwt, verifyJwt } from '../lib/jws.js';
import { toPublicJwk } from '../lib/keys.js';

/**
 * Aadhaar offline verification, as done by an OVSE (Offline Verification Seeking Entity) registered
 * with UIDAI. The student hands over a UIDAI-signed offline proof (Paperless Offline e-KYC or the
 * Secure QR code); the OVSE checks UIDAI's signature and matches the details with the institution's
 * student record. Under the Aadhaar Act the Aadhaar number is never stored, so only the outcome and
 * a hash of it are kept.
 *
 * The prototype ships a simulated UIDAI: it signs sample proofs with its own key. A UIDAI-backed
 * provider would implement the same `id` and `verifySignature(proof)` and replace it.
 */

export const IDENTITY_METHOD = 'AADHAAR_OVSE';

/**
 * TruSpend accepts only recently generated offline proofs, so an old download cannot be reused. 72 hours
 * is the prototype's choice; confirm the window with the OVSE's own UIDAI compliance rules.
 */
export const MAX_PROOF_AGE_HOURS = 72;

export const SAMPLE_SCENARIOS = ['MATCH', 'NAME_MISMATCH', 'DOB_MISMATCH', 'STALE'];

const PROOF_TYPE = 'aadhaar-offline-ekyc+jwt';
const HOUR_MS = 60 * 60 * 1000;

const isoToAadhaarDate = (iso) => `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}`;
const aadhaarDateToIso = (value) => (/^\d{2}-\d{2}-\d{4}$/.test(value) ? `${value.slice(6)}-${value.slice(3, 5)}-${value.slice(0, 2)}` : null);
const timestampDigits = (date) => date.toISOString().replace(/\D/g, '').slice(0, 17);

/** Name tokens without case, punctuation or accents, in a fixed order. */
const nameTokens = (name) =>
  String(name)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .sort()
    .join(' ');

export class SimulatedOvseProvider {
  id = 'SIMULATED';
  label = 'Simulated UIDAI';

  constructor(keys, clock) {
    this.keys = keys;
    this.clock = clock;
  }

  /**
   * A sample offline proof for a student, signed by the simulated UIDAI. It carries only what the
   * check needs. The reference ID mimics UIDAI's (4 digits and a timestamp) but its digits are random.
   */
  createSampleProof(student, scenario = 'MATCH') {
    const now = this.clock();
    const generatedAt = scenario === 'STALE' ? new Date(now.getTime() - (MAX_PROOF_AGE_HOURS + 24) * HOUR_MS) : now;
    const name = scenario === 'NAME_MISMATCH' ? 'Rahul Verma' : `${student.givenName} ${student.familyName}`;
    const dob = scenario === 'DOB_MISMATCH' ? '1990-01-01' : student.dateOfBirth;
    const payload = {
      simulated: true,
      referenceId: `${String(randomInt(0, 10_000)).padStart(4, '0')}${timestampDigits(generatedAt)}`,
      name,
      dob: isoToAadhaarDate(dob),
      generatedAt: generatedAt.toISOString(),
    };
    return signJwt({ typ: PROOF_TYPE, kid: 'uidai-simulated-1' }, payload, this.keys.simulatedUidaiKey());
  }

  /** Returns the proof's payload if UIDAI's (here, the simulated UIDAI's) signature is valid, else null. */
  verifySignature(proof) {
    const decoded = verifyJwt(proof, toPublicJwk(this.keys.simulatedUidaiKey()));
    if (!decoded || decoded.header.typ !== PROOF_TYPE) return null;
    const p = decoded.payload;
    if (typeof p.name !== 'string' || typeof p.dob !== 'string' || typeof p.generatedAt !== 'string') return null;
    return p;
  }
}

/**
 * Checks an offline Aadhaar proof against the institution's student record. Returns the outcome with
 * a check list, plus the hash written to DRUNIX. Nothing from the proof itself is returned or kept.
 */
export function checkAadhaarProof({ provider, proof, student, now, bindTo }) {
  const checks = [];
  const check = (id, label, passed, detail) => {
    checks.push({ id, label, passed, detail });
    return passed;
  };

  const payload = provider.verifySignature(proof);
  if (check('uidaiSignature', 'UIDAI signature', payload !== null, payload ? `Signed by ${provider.label}` : 'The proof is not signed by UIDAI or was altered')) {
    const generated = Date.parse(payload.generatedAt);
    const ageHours = (now.getTime() - generated) / HOUR_MS;
    check(
      'proofAge',
      'Proof is recent',
      Number.isFinite(generated) && ageHours >= -0.1 && ageHours <= MAX_PROOF_AGE_HOURS,
      Number.isFinite(generated) && ageHours <= MAX_PROOF_AGE_HOURS
        ? `Generated within the last ${MAX_PROOF_AGE_HOURS} hours`
        : `Older than ${MAX_PROOF_AGE_HOURS} hours: download a fresh offline proof`,
    );
    const nameMatches = nameTokens(payload.name) === nameTokens(`${student.givenName} ${student.familyName}`);
    check('nameMatch', 'Name matches the student record', nameMatches, nameMatches ? 'Name on Aadhaar matches the registrar record' : 'Name on Aadhaar does not match the registrar record');
    const dobMatches = aadhaarDateToIso(payload.dob) === student.dateOfBirth;
    check('dobMatch', 'Date of birth matches', dobMatches, dobMatches ? 'Date of birth matches the registrar record' : 'Date of birth does not match the registrar record');
  }

  const passed = checks.every((c) => c.passed);
  const verifiedAt = now.toISOString();
  const resultHash = hashRecord({
    method: IDENTITY_METHOD,
    provider: provider.id,
    passed,
    verifiedAt,
    ...bindTo,
    proofDigest: sha256Hex(proof),
  });
  return { method: IDENTITY_METHOD, provider: provider.id, passed, verifiedAt, resultHash, checks };
}
