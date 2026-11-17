import { randomInt, randomUUID } from 'node:crypto';
import { conflict, notFound } from '../lib/errors.js';
import { addMonths } from '../lib/format.js';
import { newId } from '../lib/ids.js';
import { signJwt } from '../lib/jws.js';
import { toPublicJwk } from '../lib/keys.js';
import { issueSdJwtVc } from './sd-jwt.js';
import { encodeList, emptyBitstring, STATUS_LIST_BITS, setBit } from './status-list.js';
import { signBbsCredential, STUDENT_CONTEXT } from './bbs.js';

export const ELIGIBILITY_CREDENTIAL_TYPE = 'StudentEligibilityCredential';

/** Claims a student eligibility credential carries. Every one is selectively disclosable. */
export const ELIGIBILITY_CLAIMS = [
  'givenName',
  'familyName',
  'studentId',
  'dateOfBirth',
  'programme',
  'yearOfStudy',
  'enrolmentStatus',
  'learningGrantEligible',
  'cgpa',
  'scholarshipCategory',
  'email', 'phone', 'department', 'enrolmentFrom', 'enrolmentUntil',
];

/**
 * The institution's credential issuer (registrar office). In a real deployment this runs
 * on the institution's own infrastructure; it is co-hosted here only for the prototype.
 */
export class IssuerService {
  store;
  keys;
  baseUrl;

  constructor(store, keys, baseUrl) {
    this.store = store;
    this.keys = keys;
    this.baseUrl = baseUrl;
  }

  async identity(institutionId) {
    const institution = await this.store.get('institutions', institutionId);
    if (!institution) throw notFound(`Institution ${institutionId} not found`);
    const bbsKey = await this.keys.issuerBbsKey(institutionId, institution.issuerDid);
    return {
      institutionId,
      did: institution.issuerDid,
      name: institution.name,
      kid: `${institution.issuerDid}#key-1`,
      publicKeyJwk: toPublicJwk(this.keys.issuerKey(institutionId)),
      bbsPublicKeyMultibase: (await bbsKey.export({ publicKey: true })).publicKeyMultibase,
    };
  }

  async didDocument(institutionId) {
    const id = await this.identity(institutionId);
    const key = await this.keys.issuerBbsKey(institutionId, id.did);
    const publicKey = await key.export({ publicKey: true });
    return {
      '@context': ['https://www.w3.org/ns/did/v1', 'https://w3id.org/security/multikey/v1', 'https://w3id.org/security/suites/jws-2020/v1'],
      id: id.did,
      verificationMethod: [publicKey, { id: id.kid, type: 'JsonWebKey2020', controller: id.did, publicKeyJwk: id.publicKeyJwk }],
      assertionMethod: [publicKey.id, id.kid],
      // The existing Ed25519 key on DRUNIX authorises this BBS key. Old ledgers do not need
      // replacing and a verifier must verify this attestation before trusting the DID document.
      bbsKeyAttestation: signJwt({ typ: 'truspend-bbs-key+jwt', kid: id.kid },
        { iss: id.did, verificationMethod: publicKey }, this.keys.issuerKey(institutionId)),
    };
  }

  async resolveDidDocument(did) {
    const institution = await this.store.findOne('institutions', { issuerDid: did });
    if (!institution) throw notFound('Unknown issuer');
    return this.didDocument(institution.id);
  }

  statusListUrl(institutionId) {
    return `${this.baseUrl}/api/issuer/${institutionId}/status/1`;
  }

  /** Issues (or re-issues) the student's eligibility credential from registrar records. */
  async issueEligibilityCredential(studentId, holder, { format = 'bbs-2023' } = {}) {
    if (format === 'vc+sd-jwt') return this.issueLegacyEligibilityCredential(studentId, holder);
    const student = await this.store.get('students', studentId);
    if (!student) throw notFound('Student not found');
    const issuer = await this.identity(student.institutionId);
    const key = await this.keys.issuerBbsKey(student.institutionId, issuer.did);
    const list = await this.ensureStatusList(student.institutionId);
    const statusListIndex = await this.allocateIndex(list.id);
    const statusListUrl = this.statusListUrl(student.institutionId);
    const now = new Date();
    // End the identity credential at the recorded course end, never beyond the usual one year.
    const courseEnd = student.enrolmentUntil ? new Date(`${student.enrolmentUntil}T23:59:59.999Z`) : null;
    if (courseEnd && courseEnd <= now) throw conflict('Cannot issue an identity credential after the course end date');
    const validUntil = new Date(Math.min(addMonths(now, 12).getTime(), courseEnd?.getTime() ?? Infinity));
    const credentialUrn = `urn:uuid:${randomUUID()}`;
    const claims = Object.fromEntries(ELIGIBILITY_CLAIMS.map((name) => [name, name === 'studentId' ? student.id : student[name]])
      .filter(([, value]) => value !== undefined && value !== null && value !== ''));
    const verifiableCredential = await signBbsCredential({
      '@context': ['https://www.w3.org/ns/credentials/v2', STUDENT_CONTEXT],
      id: credentialUrn,
      type: ['VerifiableCredential', ELIGIBILITY_CREDENTIAL_TYPE],
      issuer: { id: issuer.did, name: issuer.name },
      validFrom: now.toISOString(),
      validUntil: validUntil.toISOString(),
      credentialSubject: { id: holder.did, ...claims },
      credentialStatus: {
        id: `${statusListUrl}#${statusListIndex}`,
        type: 'BitstringStatusListEntry',
        statusPurpose: 'revocation',
        statusListIndex: String(statusListIndex),
        statusListCredential: statusListUrl,
      },
    }, key, await this.didDocument(student.institutionId));
    const record = await this.store.insert('issuedCredentials', {
      id: newId('CRED'), institutionId: student.institutionId, studentId, credentialUrn,
      subjectDid: holder.did, format: 'bbs-2023', statusListUrl, statusListIndex,
      issuedAt: now.toISOString(), validUntil: validUntil.toISOString(), status: 'ACTIVE',
    });
    return { record, verifiableCredential };
  }

  /** Compatibility for credentials issued before the BBS upgrade. New routes only issue BBS. */
  async issueLegacyEligibilityCredential(studentId, holder) {
    const student = await this.store.get('students', studentId);
    if (!student) throw notFound(`Student ${studentId} not found`);
    const issuer = await this.identity(student.institutionId);
    const list = await this.ensureStatusList(student.institutionId);
    const statusListIndex = await this.allocateIndex(list.id);
    const statusListUrl = this.statusListUrl(student.institutionId);

    const now = new Date();
    const validUntil = addMonths(now, 12);
    const credentialUrn = `urn:uuid:${randomUUID()}`;
    const sdJwt = issueSdJwtVc({
      payload: {
        '@context': ['https://www.w3.org/ns/credentials/v2', `${this.baseUrl}/contexts/student-eligibility/v1`],
        type: ['VerifiableCredential', ELIGIBILITY_CREDENTIAL_TYPE],
        id: credentialUrn,
        issuer: { id: issuer.did, name: issuer.name },
        validFrom: now.toISOString(),
        validUntil: validUntil.toISOString(),
        credentialSubject: { id: holder.did },
        credentialStatus: {
          id: `${statusListUrl}#${statusListIndex}`,
          type: 'BitstringStatusListEntry',
          statusPurpose: 'revocation',
          statusListIndex: String(statusListIndex),
          statusListCredential: statusListUrl,
        },
        cnf: { jwk: holder.publicKeyJwk },
        iat: Math.floor(now.getTime() / 1000),
      },
      selectiveClaims: {
        givenName: student.givenName,
        familyName: student.familyName,
        studentId: student.id,
        dateOfBirth: student.dateOfBirth,
        programme: student.programme,
        yearOfStudy: student.yearOfStudy,
        enrolmentStatus: student.enrolmentStatus,
        learningGrantEligible: student.learningGrantEligible,
        cgpa: student.cgpa,
        scholarshipCategory: student.scholarshipCategory,
      },
      issuerKey: this.keys.issuerKey(student.institutionId),
      kid: issuer.kid,
    });

    const record = await this.store.insert('issuedCredentials', {
      id: newId('CRED'),
      institutionId: student.institutionId,
      studentId,
      credentialUrn,
      subjectDid: holder.did,
      statusListUrl,
      statusListIndex,
      issuedAt: now.toISOString(),
      validUntil: validUntil.toISOString(),
      status: 'ACTIVE',
    });
    return { record, sdJwt };
  }

  async revoke(credentialId, reason) {
    const credential = await this.store.get('issuedCredentials', credentialId);
    if (!credential) throw notFound('Credential not found');
    const list = await this.ensureStatusList(credential.institutionId);
    // Set the bit on the latest version of the list, so concurrent revocations are all kept.
    await this.store.update('statusLists', list.id, (l) => {
      const bits = Buffer.from(l.bits, 'base64url');
      setBit(bits, credential.statusListIndex, true);
      return { ...l, bits: bits.toString('base64url') };
    });
    return this.store.update('issuedCredentials', credentialId, (c) => ({
      ...c,
      status: 'REVOKED',
      revokedAt: new Date().toISOString(),
      revocationReason: reason,
    }));
  }

  /** The signed BitstringStatusListCredential (vc+jwt) a verifier fetches. */
  async statusListCredential(institutionId) {
    const issuer = await this.identity(institutionId);
    const list = await this.ensureStatusList(institutionId);
    const url = this.statusListUrl(institutionId);
    return signJwt(
      { typ: 'vc+jwt', kid: issuer.kid },
      {
        '@context': ['https://www.w3.org/ns/credentials/v2'],
        id: url,
        type: ['VerifiableCredential', 'BitstringStatusListCredential'],
        issuer: issuer.did,
        validFrom: new Date().toISOString(),
        credentialSubject: {
          id: `${url}#list`,
          type: 'BitstringStatusList',
          statusPurpose: 'revocation',
          encodedList: encodeList(Buffer.from(list.bits, 'base64url')),
        },
      },
      this.keys.issuerKey(institutionId),
    );
  }

  /** Resolves a status list URL issued by this service. A production verifier would fetch it over HTTPS. */
  async resolveStatusList(url) {
    const match = /\/api\/issuer\/([A-Za-z0-9_-]+)\/status\/1$/.exec(url);
    if (!match || url !== this.statusListUrl(match[1])) throw notFound(`Unknown status list ${url}`);
    return this.statusListCredential(match[1]);
  }

  async ensureStatusList(institutionId) {
    const id = `${institutionId}-revocation-1`;
    const existing = await this.store.get('statusLists', id);
    if (existing) return existing;
    try {
      return await this.store.insert('statusLists', {
        id,
        institutionId,
        purpose: 'revocation',
        bits: emptyBitstring().toString('base64url'),
        usedIndices: [],
      });
    } catch (err) {
      // Another request created it first (unique id).
      if (err?.code === 11000) return this.store.get('statusLists', id);
      throw err;
    }
  }

  /** Random, unused index, so list positions do not leak issuance order. */
  async allocateIndex(listId) {
    let index;
    await this.store.update('statusLists', listId, (l) => {
      const used = new Set(l.usedIndices);
      do index = randomInt(STATUS_LIST_BITS);
      while (used.has(index));
      return { ...l, usedIndices: [...l.usedIndices, index] };
    });
    return index;
  }
}
