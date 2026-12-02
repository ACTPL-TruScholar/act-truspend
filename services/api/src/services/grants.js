import { randomBytes } from 'node:crypto';
import { buildPolicy, policyHash } from '../consent/policy.js';
import { consentTerms, TERMS_VERSION } from '../consent/terms.js';
import { badRequest, conflict, notFound, unprocessable } from '../lib/errors.js';
import { addMonths } from '../lib/format.js';
import { newId } from '../lib/ids.js';
import { checkAadhaarProof, IDENTITY_METHOD, MAX_PROOF_AGE_HOURS } from '../identity/aadhaar-ovse.js';
import { logger } from '../lib/logger.js';

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const OPEN_STATUSES = ['ACTIVE', 'PENDING_ELIGIBILITY', 'SUSPENDED'];
const NEWEST_FIRST = { sort: { createdAt: -1 } };

const CLAIM_PURPOSES = {
  enrolmentStatus: 'Confirms you are currently enrolled',
  learningGrantEligible: 'Confirms the institution has marked you eligible for this grant',
  programme: 'Lets the institution report grant use by programme',
};

/** Grant lifecycle: creation, consent policy versions, eligibility and activation, status changes. */
export class GrantService {
  d;
  payments = null;

  constructor(deps) {
    this.d = deps;
  }

  attachPayments(payments) {
    this.payments = payments;
  }

  // ---- Queries ----

  async institution(institutionId) {
    const institution = await this.d.store.get('institutions', institutionId);
    if (!institution) throw notFound('Institution not found');
    return institution;
  }

  async getForInstitution(actor, grantId) {
    const grant = await this.d.store.get('grants', grantId);
    if (!grant || grant.institutionId !== actor.institutionId) throw notFound('Grant not found');
    return grant;
  }

  async getForStudent(actor, grantId) {
    const grant = await this.d.store.get('grants', grantId);
    if (!grant || grant.studentId !== actor.studentId) throw notFound('Grant not found');
    return grant;
  }

  async listForInstitution(institutionId) {
    return this.d.store.find('grants', { institutionId }, NEWEST_FIRST);
  }

  async listForStudent(studentId) {
    return this.d.store.find('grants', { studentId }, NEWEST_FIRST);
  }

  async consentVersions(grantId) {
    return this.d.store.find('consentVersions', { grantId }, { sort: { version: 1 } });
  }

  async terms(grant) {
    return consentTerms(grant, await this.institution(grant.institutionId));
  }

  // ---- Institution actions ----

  async createGrant(actor, input) {
    const institution = await this.institution(actor.institutionId);
    const student = await this.d.store.get('students', input.studentId);
    if (!student || student.institutionId !== institution.id) throw notFound('Student not found');
    if (input.rules.maxTransactionPaise > input.amountPaise) throw badRequest('Per-transaction limit cannot exceed the grant amount');
    const duplicate = await this.d.store.findOne('grants', {
      studentId: student.id,
      programName: input.programName,
      status: { $in: OPEN_STATUSES },
    });
    if (duplicate) throw conflict(`This student already has an open ${input.programName} (${duplicate.id})`);

    const now = this.d.clock();
    const policy = buildPolicy(input.rules, institution);
    const hash = policyHash(policy);
    const grantId = newId('GRANT');
    const programRef = programRefFor(input.programName);
    const validFrom = now.toISOString();
    const validUntil = addMonths(now, input.validityMonths).toISOString();
    const beneficiaryRef = this.d.pseudonyms.beneficiaryRef(institution.id, student.id);

    const tx = await this.d.ledger.submit('CreateGrant', {
      grantId,
      programRef,
      institutionId: institution.id,
      beneficiaryRef,
      amountPaise: input.amountPaise,
      currency: 'INR',
      validFrom,
      validUntil,
      consentPolicyHash: hash,
    });

    await this.d.store.insert('consentVersions', {
      id: `${grantId}-v1`,
      grantId,
      version: 1,
      policy,
      policyHash: hash,
      createdAt: tx.timestamp,
      createdBy: actor.id,
      ledgerTxId: tx.txId,
    });
    const grant = await this.d.store.insert('grants', {
      id: grantId,
      institutionId: institution.id,
      studentId: student.id,
      programName: input.programName,
      programRef,
      beneficiaryRef,
      amountPaise: input.amountPaise,
      utilisedPaise: 0,
      heldPaise: 0,
      validFrom,
      validUntil,
      status: 'PENDING_ELIGIBILITY',
      consentVersion: 1,
      policy,
      policyHash: hash,
      createdAt: tx.timestamp,
      createdBy: actor.id,
      updatedAt: tx.timestamp,
      ledger: { createdTxId: tx.txId },
    });
    logger.info('Grant created', { grantId, institutionId: institution.id, actor: actor.id, txId: tx.txId });
    return grant;
  }

  async updatePolicy(actor, grantId, rules) {
    return this.d.mutex.run(grantId, async () => {
      const grant = await this.getForInstitution(actor, grantId);
      if (grant.status === 'CLOSED' || grant.status === 'EXPIRED') throw conflict(`Grant is ${grant.status.toLowerCase()}`);
      if (rules.maxTransactionPaise > grant.amountPaise) throw badRequest('Per-transaction limit cannot exceed the grant amount');
      const policy = buildPolicy(rules, await this.institution(grant.institutionId));
      const hash = policyHash(policy);
      if (hash === grant.policyHash) throw badRequest('The new rules are identical to the current version');
      const version = grant.consentVersion + 1;
      const tx = await this.d.ledger.submit('UpdateConsentPolicy', { grantId, consentVersion: version, consentPolicyHash: hash });
      await this.d.store.insert('consentVersions', {
        id: `${grantId}-v${version}`,
        grantId,
        version,
        policy,
        policyHash: hash,
        createdAt: tx.timestamp,
        createdBy: actor.id,
        ledgerTxId: tx.txId,
      });
      logger.info('Consent policy updated', { grantId, version, actor: actor.id, txId: tx.txId });
      return await this.d.store.update('grants', grantId, (g) => ({
        ...g,
        policy,
        policyHash: hash,
        consentVersion: version,
        updatedAt: tx.timestamp,
      }));
    });
  }

  async changeStatus(actor, grantId, status, reason) {
    return this.d.mutex.run(grantId, async () => {
      await this.getForInstitution(actor, grantId);
      return this.applyStatusLocked(grantId, status, reason, actor.id);
    });
  }

  // ---- Student actions ----

  async requestEligibility(actor, grantId) {
    const grant = await this.getForStudent(actor, grantId);
    if (grant.status !== 'PENDING_ELIGIBILITY') throw conflict('Eligibility has already been settled for this grant');
    const institution = await this.institution(grant.institutionId);
    const now = this.d.clock();
    const challenge = await this.d.store.insert('challenges', {
      id: newId('CHL', 10),
      grantId,
      studentId: grant.studentId,
      nonce: randomBytes(18).toString('base64url'),
      audience: this.d.verifierAudience,
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + CHALLENGE_TTL_MS).toISOString(),
    });
    const { eligibility } = grant.policy;
    return {
      challengeId: challenge.id,
      nonce: challenge.nonce,
      audience: challenge.audience,
      expiresAt: challenge.expiresAt,
      credentialType: eligibility.credentialType,
      trustedIssuers: eligibility.trustedIssuerDids.map((did) => ({ did, name: did === institution.issuerDid ? institution.name : did })),
      claims: [
        ...Object.entries(eligibility.requiredClaims).map(([name, expected]) => ({
          name,
          required: true,
          purpose: CLAIM_PURPOSES[name] ?? '',
          expected,
        })),
        ...eligibility.optionalClaims.map((name) => ({ name, required: false, purpose: CLAIM_PURPOSES[name] ?? '' })),
      ],
      terms: await this.terms(grant),
      // Every activation needs Aadhaar offline verification (OVSE) of the beneficiary first.
      identity: {
        required: true,
        method: IDENTITY_METHOD,
        provider: this.d.ovse.id,
        simulated: this.d.ovse.id === 'SIMULATED',
        maxProofAgeHours: MAX_PROOF_AGE_HOURS,
      },
    };
  }

  /** Open (unused, unexpired) challenge of this grant's beneficiary, or a CHALLENGE_INVALID error. */
  async openChallenge(grant, challengeId, now) {
    const challenge = await this.d.store.get('challenges', challengeId);
    if (
      !challenge ||
      challenge.grantId !== grant.id ||
      challenge.studentId !== grant.studentId ||
      challenge.usedAt ||
      Date.parse(challenge.expiresAt) <= now.getTime()
    ) {
      throw unprocessable('CHALLENGE_INVALID', 'This verification request has expired or was already used. Please start again.');
    }
    return challenge;
  }

  /**
   * Aadhaar offline verification (OVSE) of the beneficiary for one eligibility challenge. The proof is
   * checked against the registrar's student record and then discarded; the challenge keeps only the
   * outcome and its hash, which activation writes to DRUNIX.
   */
  async verifyIdentity(actor, grantId, input) {
    return this.d.mutex.run(grantId, async () => {
      const grant = await this.getForStudent(actor, grantId);
      if (grant.status !== 'PENDING_ELIGIBILITY') throw conflict('Eligibility has already been settled for this grant');
      if (!input.aadhaarConsent) throw unprocessable('CONSENT_REQUIRED', 'Please consent to Aadhaar offline verification to continue.');
      const now = this.d.clock();
      const challenge = await this.openChallenge(grant, input.challengeId, now);
      const student = await this.d.store.get('students', grant.studentId);
      if (!student) throw notFound('Student record not found');
      const identityCheck = checkAadhaarProof({
        provider: this.d.ovse,
        proof: input.proof,
        student,
        now,
        bindTo: { grantId, challengeId: challenge.id },
      });
      await this.d.store.update('challenges', challenge.id, (c) => ({ ...c, identityCheck }));
      logger.info('Aadhaar offline verification', { grantId, passed: identityCheck.passed, provider: identityCheck.provider });
      return identityCheck;
    });
  }

  async verifyEligibility(actor, grantId, input) {
    return this.d.mutex.run(grantId, async () => {
      const grant = await this.getForStudent(actor, grantId);
      if (grant.status !== 'PENDING_ELIGIBILITY') throw conflict('Eligibility has already been settled for this grant');

      const now = this.d.clock();
      const challenge = await this.openChallenge(grant, input.challengeId, now);
      // Consume the challenge atomically: of two concurrent requests, only one sees it unused.
      await this.d.store.update('challenges', challenge.id, (c) => {
        if (c.usedAt)
          throw unprocessable('CHALLENGE_INVALID', 'This verification request has expired or was already used. Please start again.');
        return { ...c, usedAt: now.toISOString() };
      });

      if (!input.consentAccepted) throw unprocessable('CONSENT_REQUIRED', 'Please accept the consent notice to activate the grant.');
      const terms = await this.terms(grant);
      if (input.termsHash !== terms.hash) throw unprocessable('TERMS_CHANGED', 'The consent notice has changed. Please review it again.');

      const { eligibility } = grant.policy;
      const verification = await this.d.verifier.verify(input.presentation, {
        nonce: challenge.nonce,
        audience: challenge.audience,
        credentialType: eligibility.credentialType,
        trustedIssuerDids: eligibility.trustedIssuerDids,
        requiredClaims: eligibility.requiredClaims,
        optionalClaims: eligibility.optionalClaims,
        expectedSubjectDid: (await this.d.wallet.holder(grant.studentId)).did,
      });
      const identity = challenge.identityCheck;
      const identityPassed = identity?.passed === true;
      verification.checks.push({
        id: 'aadhaarIdentity',
        label: 'Aadhaar identity (OVSE)',
        passed: identityPassed,
        detail: !identity
          ? 'Aadhaar offline verification was not completed'
          : identityPassed
            ? `Beneficiary verified by Aadhaar offline verification${identity.provider === 'SIMULATED' ? ' (simulated UIDAI)' : ''}`
            : 'Aadhaar details did not match the registrar record',
      });
      verification.verified = verification.verified && identityPassed;
      if (!verification.verified) {
        logger.info('Eligibility verification failed', { grantId, failed: verification.checks.filter((c) => !c.passed).map((c) => c.id) });
        throw unprocessable('ELIGIBILITY_NOT_VERIFIED', 'Eligibility could not be verified.', { verification });
      }

      const tx = await this.d.ledger.submit('ActivateGrant', {
        grantId,
        presentationHash: verification.presentationHash,
        issuerDid: verification.issuerDid,
        termsHash: terms.hash,
        identityCheck: { method: identity.method, provider: identity.provider, resultHash: identity.resultHash, verifiedAt: identity.verifiedAt },
      });
      const issued = await this.d.store.findOne('issuedCredentials', { credentialUrn: verification.credentialId });
      const updated = await this.d.store.update('grants', grantId, (g) => ({
        ...g,
        status: 'ACTIVE',
        eligibility: {
          verifiedAt: tx.timestamp,
          issuerDid: verification.issuerDid,
          credentialId: issued?.id ?? verification.credentialId ?? 'unknown',
          subjectDid: verification.subjectDid,
          statusListUrl: verification.statusListUrl,
          statusListIndex: verification.statusListIndex,
          disclosedClaims: verification.disclosedClaims,
          presentationHash: verification.presentationHash,
          checks: verification.checks,
          identity,
        },
        studentConsent: { termsVersion: TERMS_VERSION, termsHash: terms.hash, acceptedAt: tx.timestamp },
        updatedAt: tx.timestamp,
        ledger: { ...g.ledger, activatedTxId: tx.txId },
      }));
      logger.info('Grant activated', { grantId, txId: tx.txId });
      return { grant: updated, verification };
    });
  }

  /** Student withdraws consent (or declines a pending grant). The grant closes for further payments. */
  async withdrawConsent(actor, grantId) {
    return this.d.mutex.run(grantId, async () => {
      const grant = await this.getForStudent(actor, grantId);
      if (grant.status === 'CLOSED' || grant.status === 'EXPIRED') throw conflict(`Grant is already ${grant.status.toLowerCase()}`);
      const declining = grant.status === 'PENDING_ELIGIBILITY';
      const updated = await this.applyStatusLocked(
        grantId,
        'CLOSED',
        declining ? 'Beneficiary declined the grant' : 'Beneficiary withdrew consent',
        actor.id,
      );
      return await this.d.store.update('grants', updated.id, (g) => ({
        ...g,
        studentConsent: g.studentConsent ? { ...g.studentConsent, withdrawnAt: g.updatedAt } : undefined,
      }));
    });
  }

  // ---- System ----

  /** Marks grants past their validity as EXPIRED on the ledger and off-chain. */
  async expireDue() {
    // validUntil is an ISO 8601 UTC string, so string order is time order.
    const due = await this.d.store.find('grants', { status: { $in: OPEN_STATUSES }, validUntil: { $lte: this.d.clock().toISOString() } });
    for (const grant of due) {
      await this.d.mutex.run(grant.id, () => this.expireIfDueLocked(grant.id));
    }
    return due.length;
  }

  /** Caller must hold the grant lock. */
  async expireIfDueLocked(grantId) {
    const grant = await this.d.store.get('grants', grantId);
    const open = OPEN_STATUSES.includes(grant.status);
    if (!open || Date.parse(grant.validUntil) > this.d.clock().getTime()) return grant;
    return this.applyStatusLocked(grantId, 'EXPIRED', 'Validity period ended', 'system');
  }

  async applyStatusLocked(grantId, status, reason, actorId) {
    const grant = await this.d.store.get('grants', grantId);
    if (grant.status === status) throw conflict(`Grant is already ${status.toLowerCase()}`);
    if (status === 'ACTIVE' && grant.status !== 'SUSPENDED') throw conflict('Only a suspended grant can be resumed');
    const tx = await this.d.ledger.submit('UpdateGrantStatus', { grantId, status, reason });
    if (status === 'CLOSED' || status === 'EXPIRED') {
      await this.payments?.cancelPendingReviewsLocked(grantId, status === 'CLOSED' ? `Grant closed: ${reason}` : 'Grant expired');
    }
    logger.info('Grant status changed', { grantId, from: grant.status, to: status, actor: actorId, txId: tx.txId });
    return await this.d.store.update('grants', grantId, (g) => ({ ...g, status, statusReason: reason, updatedAt: tx.timestamp }));
  }
}

export function programRefFor(programName) {
  const slug = programName
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56);
  return `PRG-${slug || 'GRANT'}`;
}
