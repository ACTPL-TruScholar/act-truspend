import { hashRecord, sha256Hex } from '../lib/canonical.js';
import { decodeJwt, verifyJwt } from '../lib/jws.js';
import { didJwk, isEd25519PublicJwk } from '../lib/keys.js';
import { LedgerError } from '../ledger/types.js';
import { decodeDisclosure, sdHash, splitSdJwt } from './sd-jwt.js';
import { decodeList, getBit } from './status-list.js';
import { verifyBbsCredential, STUDENT_CONTEXT } from './bbs.js';

const KB_MAX_AGE_SECONDS = 300;
const CLOCK_SKEW_SECONDS = 60;

/**
 * TruSpend's verifier. Trust anchors (issuer DIDs and keys) come from the DRUNIX issuer registry,
 * so every participating organisation verifies against the same list.
 */
export class VerifierService {
  ledger;
  resolveStatusList;
  clock;
  resolveDidDocument;

  constructor(ledger, resolveStatusList, clock = () => new Date(), resolveDidDocument = null) {
    this.ledger = ledger;
    this.resolveStatusList = resolveStatusList;
    this.clock = clock;
    this.resolveDidDocument = resolveDidDocument;
  }

  async verify(presentation, request) {
    if (presentation.trimStart().startsWith('{')) return this.verifyBbs(presentation, request);
    const checks = [];
    const result = {
      verified: false,
      checks,
      issuerDid: null,
      issuerName: null,
      credentialId: null,
      subjectDid: null,
      statusListUrl: null,
      statusListIndex: null,
      disclosedClaims: {},
      discardedClaims: [],
      presentationHash: sha256Hex(presentation),
    };
    const check = (id, label, passed, detail) => {
      checks.push({ id, label, passed, detail });
      return passed;
    };
    const done = () => {
      result.verified = checks.every((c) => c.passed);
      return result;
    };

    // 1. Structure
    let parts;
    let decoded;
    try {
      parts = splitSdJwt(presentation);
      decoded = decodeJwt(parts.jwt);
    } catch (err) {
      check('format', 'Credential format', false, `Presentation could not be parsed: ${err.message}`);
      return done();
    }
    if (
      !check(
        'format',
        'Credential format',
        decoded.header.typ === 'vc+sd-jwt' && decoded.header.alg === 'EdDSA',
        'W3C Verifiable Credential secured as SD-JWT (EdDSA)',
      )
    ) {
      return done();
    }
    const payload = decoded.payload;

    // 2. Trusted issuer, resolved from the DRUNIX registry
    const issuerDid = typeof payload.issuer === 'string' ? payload.issuer : payload.issuer?.id;
    result.issuerDid = issuerDid ?? null;
    let issuerKey = null;
    if (issuerDid && request.trustedIssuerDids.includes(issuerDid)) {
      try {
        const issuer = await this.ledger.query('GetIssuer', issuerDid);
        if (issuer.status === 'ACTIVE') {
          issuerKey = issuer.publicKeyJwk;
          result.issuerName = issuer.name;
        }
      } catch (err) {
        if (!(err instanceof LedgerError && err.code === 'NOT_FOUND')) throw err;
      }
    }
    if (
      !check(
        'issuer',
        'Trusted issuer',
        issuerKey !== null,
        issuerKey
          ? `${result.issuerName} is an active issuer in the DRUNIX registry`
          : `Issuer ${issuerDid ?? '(missing)'} is not a trusted, active issuer for this grant`,
      )
    ) {
      return done();
    }

    // 3. Issuer signature
    if (
      !check(
        'signature',
        'Issuer signature',
        verifyJwt(parts.jwt, issuerKey) !== null,
        'Signature verified against the registered issuer key',
      )
    ) {
      return done();
    }

    // 4. Type and validity
    const types = Array.isArray(payload.type) ? payload.type : [];
    check('type', 'Credential type', types.includes(request.credentialType), `Credential is a ${request.credentialType}`);
    const now = this.clock().getTime();
    const validFrom = typeof payload.validFrom === 'string' ? Date.parse(payload.validFrom) : NaN;
    const validUntil = typeof payload.validUntil === 'string' ? Date.parse(payload.validUntil) : NaN;
    check(
      'validity',
      'Validity period',
      validFrom <= now + CLOCK_SKEW_SECONDS * 1000 && now < validUntil,
      Number.isNaN(validUntil) ? 'Credential has no validity period' : `Valid until ${new Date(validUntil).toISOString().slice(0, 10)}`,
    );
    result.credentialId = typeof payload.id === 'string' ? payload.id : null;

    // 5. Disclosures must match digests the issuer signed
    const digests = new Set(Array.isArray(payload.credentialSubject?._sd) ? payload.credentialSubject._sd : []);
    const disclosed = {};
    let disclosureProblem = null;
    const seen = new Set();
    for (const encoded of parts.disclosures) {
      try {
        const d = decodeDisclosure(encoded);
        if (!digests.has(d.digest)) disclosureProblem = `Claim "${d.name}" was not signed by the issuer`;
        else if (seen.has(d.digest) || d.name in disclosed) disclosureProblem = `Claim "${d.name}" disclosed twice`;
        seen.add(d.digest);
        disclosed[d.name] = d.value;
      } catch (err) {
        disclosureProblem = err.message;
      }
    }
    check(
      'disclosures',
      'Selective disclosures',
      disclosureProblem === null,
      disclosureProblem ?? `${parts.disclosures.length} claim(s) disclosed, each matching an issuer-signed digest`,
    );

    // 6. Holder binding: the student's wallet signed this exact presentation for this request
    const cnf = payload.cnf?.jwk;
    let bindingProblem = null;
    if (!isEd25519PublicJwk(cnf)) bindingProblem = 'Credential has no holder key (cnf)';
    else if (!parts.kbJwt) bindingProblem = 'Presentation has no key-binding proof';
    else {
      const kb = verifyJwt(parts.kbJwt, cnf);
      const iat = kb?.payload.iat;
      if (!kb || kb.header.typ !== 'kb+jwt') bindingProblem = 'Key-binding signature is invalid';
      else if (kb.payload.nonce !== request.nonce) bindingProblem = 'Presentation was made for a different request (nonce mismatch)';
      else if (kb.payload.aud !== request.audience) bindingProblem = 'Presentation was made for a different verifier';
      else if (typeof iat !== 'number' || iat * 1000 < now - KB_MAX_AGE_SECONDS * 1000 || iat * 1000 > now + CLOCK_SKEW_SECONDS * 1000) {
        bindingProblem = 'Presentation is too old or dated in the future';
      } else if (kb.payload.sd_hash !== sdHash(parts.jwt, parts.disclosures))
        bindingProblem = 'Disclosures were altered after the holder signed';
    }
    check(
      'holderBinding',
      'Holder binding',
      bindingProblem === null,
      bindingProblem ?? "Signed by the student's wallet key for this request",
    );

    // 7. Subject is the grant beneficiary
    const subjectDid = typeof payload.credentialSubject?.id === 'string' ? payload.credentialSubject.id : null;
    result.subjectDid = subjectDid;
    const keyMatchesSubject = isEd25519PublicJwk(cnf) && subjectDid === didJwk(cnf);
    check(
      'subject',
      'Beneficiary match',
      subjectDid === request.expectedSubjectDid && keyMatchesSubject,
      subjectDid === request.expectedSubjectDid ? 'Credential belongs to the grant beneficiary' : 'Credential was issued to someone else',
    );

    // 8. Revocation status
    const status = payload.credentialStatus;
    const listUrl = typeof status?.statusListCredential === 'string' ? status.statusListCredential : null;
    const index = typeof status?.statusListIndex === 'string' ? Number.parseInt(status.statusListIndex, 10) : NaN;
    result.statusListUrl = listUrl;
    result.statusListIndex = Number.isInteger(index) ? index : null;
    if (listUrl && result.statusListIndex !== null) {
      const revoked = await this.isRevoked(listUrl, result.statusListIndex, issuerKey, issuerDid);
      check(
        'status',
        'Revocation status',
        revoked === false,
        revoked === null
          ? 'Status list could not be verified'
          : revoked
            ? 'Credential has been revoked by the issuer'
            : 'Credential has not been revoked',
      );
    } else {
      check('status', 'Revocation status', false, 'Credential has no revocation status entry');
    }

    // 9. Eligibility criteria
    const unmet = Object.entries(request.requiredClaims).filter(([name, value]) => disclosed[name] !== value);
    check(
      'requiredClaims',
      'Eligibility criteria',
      unmet.length === 0,
      unmet.length === 0
        ? Object.entries(request.requiredClaims)
            .map(([n, v]) => `${n} = ${String(v)}`)
            .join(', ')
        : unmet
            .map(([n, v]) => (n in disclosed ? `${n} is ${String(disclosed[n])}, required ${String(v)}` : `${n} was not disclosed`))
            .join('; '),
    );

    // 10. Minimum disclosure: keep only what was asked for
    const allowed = new Set([...Object.keys(request.requiredClaims), ...request.optionalClaims]);
    for (const [name, value] of Object.entries(disclosed)) {
      if (allowed.has(name)) result.disclosedClaims[name] = value;
      else result.discardedClaims.push(name);
    }
    check(
      'minimumDisclosure',
      'Minimum disclosure',
      true,
      result.discardedClaims.length
        ? `Unrequested claim(s) discarded without storing: ${result.discardedClaims.join(', ')}`
        : `Only requested claims received: ${Object.keys(result.disclosedClaims).join(', ') || 'none'}`,
    );

    return done();
  }

  async verifyBbs(presentation, request) {
    const result = {
      verified: false, checks: [], issuerDid: null, issuerName: null, credentialId: null,
      subjectDid: null, statusListUrl: null, statusListIndex: null, disclosedClaims: {},
      discardedClaims: [], presentationHash: sha256Hex(presentation),
    };
    const check = (id, label, passed, detail) => {
      result.checks.push({ id, label, passed: Boolean(passed), detail });
      return Boolean(passed);
    };
    const done = () => { result.verified = result.checks.every((c) => c.passed); return result; };
    let envelope;
    try { envelope = JSON.parse(presentation); } catch { /* handled by format check */ }
    const credential = envelope?.verifiableCredential;
    if (!check('format', 'Credential format',
      envelope?.format === 'bbs-2023' && credential?.proof?.cryptosuite === 'bbs-2023' &&
      credential.proof.type === 'DataIntegrityProof' && credential.proof.proofPurpose === 'assertionMethod' &&
      JSON.stringify(credential['@context']) === JSON.stringify(['https://www.w3.org/ns/credentials/v2', STUDENT_CONTEXT]) &&
      typeof envelope.holderBinding === 'string', 'BBS signed W3C credential with a selective disclosure proof')) return done();
    const issuerDid = typeof credential.issuer === 'string' ? credential.issuer : credential.issuer?.id;
    result.issuerDid = issuerDid;
    let issuer;
    if (request.trustedIssuerDids.includes(issuerDid)) {
      issuer = await this.ledger.query('GetIssuer', issuerDid).catch((err) => {
        if (err instanceof LedgerError && err.code === 'NOT_FOUND') return null;
        throw err;
      });
    }
    if (!check('issuer', 'Trusted issuer', issuer?.status === 'ACTIVE', 'Issuer must be trusted for this grant and active on DRUNIX')) return done();
    result.issuerName = issuer.name;

    // The BBS public key is authorised by the issuer's existing on-ledger Ed25519 key.
    let document;
    let authorised = false;
    try {
      document = await this.resolveDidDocument(issuerDid);
      const binding = verifyJwt(document.bbsKeyAttestation, issuer.publicKeyJwk);
      const key = document.verificationMethod.find((k) => k.id === credential.proof.verificationMethod);
      authorised = document.id === issuerDid && binding?.header.typ === 'truspend-bbs-key+jwt' &&
        binding.payload.iss === issuerDid && key?.controller === issuerDid &&
        document.assertionMethod.includes(key.id) && hashRecord(binding.payload.verificationMethod) === hashRecord(key);
      if (issuer.bbsPublicKeyMultibase) authorised = authorised && issuer.bbsPublicKeyMultibase === key?.publicKeyMultibase;
    } catch { /* fail closed if issuer resolution or key authorisation fails */ }
    const signatureValid = authorised && await verifyBbsCredential(credential, document, { ...request, now: this.clock() });
    if (!check('signature', 'BBS derived proof', signatureValid, 'BBS proof, disclosed claims and verifier challenge must match the authorised issuer key')) return done();
    const now = this.clock().getTime();
    check('type', 'Credential type', Array.isArray(credential.type) && credential.type.includes(request.credentialType), `Credential is a ${request.credentialType}`);
    check('validity', 'Validity period', Date.parse(credential.validFrom) <= now + CLOCK_SKEW_SECONDS * 1000 &&
      now < Date.parse(credential.validUntil), `Credential validity ends ${credential.validUntil}`);
    result.credentialId = credential.id;
    const subject = credential.credentialSubject;
    result.subjectDid = subject?.id ?? null;
    let holderKey;
    try {
      if (subject.id.startsWith('did:jwk:')) holderKey = JSON.parse(Buffer.from(subject.id.slice(8), 'base64url').toString());
    } catch { /* invalid holder identifier */ }
    const binding = isEd25519PublicJwk(holderKey) ? verifyJwt(envelope.holderBinding, holderKey) : null;
    check('holderBinding', 'Holder binding', binding?.header.typ === 'truspend-vp+jwt' &&
      binding.payload.nonce === request.nonce && binding.payload.aud === request.audience &&
      typeof binding.payload.iat === 'number' && binding.payload.iat * 1000 >= now - KB_MAX_AGE_SECONDS * 1000 &&
      binding.payload.iat * 1000 <= now + CLOCK_SKEW_SECONDS * 1000 && binding.payload.credentialHash === hashRecord(credential),
    'Student wallet signed this exact derived credential for this verifier request');
    check('subject', 'Beneficiary match', subject?.id === request.expectedSubjectDid &&
      isEd25519PublicJwk(holderKey) && didJwk(holderKey) === subject.id, 'Credential belongs to the grant beneficiary');

    const status = credential.credentialStatus;
    const validStatus = status?.type === 'BitstringStatusListEntry' && status.statusPurpose === 'revocation' &&
      typeof status.statusListCredential === 'string' && typeof status.statusListIndex === 'string' && /^\d+$/.test(status.statusListIndex);
    result.statusListUrl = validStatus ? status.statusListCredential : null;
    result.statusListIndex = validStatus ? Number(status.statusListIndex) : null;
    const revoked = validStatus ? await this.isRevoked(result.statusListUrl, result.statusListIndex, issuer.publicKeyJwk, issuerDid) : null;
    check('status', 'Revocation status', revoked === false, revoked === null ? 'Credential status could not be verified' : revoked ? 'Credential has been revoked by the issuer' : 'Credential has not been revoked');
    const disclosed = Object.fromEntries(Object.entries(subject ?? {}).filter(([name]) => name !== 'id'));
    const unmet = Object.entries(request.requiredClaims).filter(([name, value]) => disclosed[name] !== value);
    check('requiredClaims', 'Eligibility criteria', unmet.length === 0,
      unmet.length ? `Required claims missing or do not match: ${unmet.map(([name]) => name).join(', ')}` : 'Required eligibility claims match');
    const allowed = new Set([...Object.keys(request.requiredClaims), ...request.optionalClaims]);
    for (const [name, value] of Object.entries(disclosed)) {
      if (allowed.has(name)) result.disclosedClaims[name] = value;
      else result.discardedClaims.push(name);
    }
    check('minimumDisclosure', 'Minimum disclosure', true, 'Only requested attributes are retained');
    return done();
  }

  /** True if revoked, false if not, null if the status list could not be verified. */
  async isRevoked(listUrl, index, issuerKey, issuerDid) {
    try {
      const token = await this.resolveStatusList(listUrl);
      const list = verifyJwt(token, issuerKey);
      const subject = list?.payload.credentialSubject;
      if (
        !list ||
        list.payload.issuer !== issuerDid ||
        subject?.statusPurpose !== 'revocation' ||
        typeof subject.encodedList !== 'string'
      ) {
        return null;
      }
      return getBit(decodeList(subject.encodedList), index);
    } catch {
      return null;
    }
  }

  /** Re-checks a stored eligibility credential's status (used before each payment). */
  async credentialStatus(issuerDid, listUrl, index) {
    const issuer = await this.ledger.query('GetIssuer', issuerDid).catch(() => null);
    if (!issuer || issuer.status !== 'ACTIVE') return 'UNKNOWN';
    const revoked = await this.isRevoked(listUrl, index, issuer.publicKeyJwk, issuerDid);
    return revoked === null ? 'UNKNOWN' : revoked ? 'REVOKED' : 'ACTIVE';
  }
}
