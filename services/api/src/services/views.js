import { availablePaise } from '../consent/engine.js';
import { DAY_MS } from '../lib/format.js';

/** API representations. Each audience gets only the fields it needs. */

export function grantView(grant, institution, now, student) {
  return {
    id: grant.id,
    programName: grant.programName,
    programRef: grant.programRef,
    status: grant.status,
    statusReason: grant.statusReason ?? null,
    institution: { id: institution.id, name: institution.name, shortName: institution.shortName },
    sponsorName: institution.sponsorName,
    amountPaise: grant.amountPaise,
    utilisedPaise: grant.utilisedPaise,
    heldPaise: grant.heldPaise,
    availablePaise: Math.max(0, availablePaise(grant)),
    validFrom: grant.validFrom,
    validUntil: grant.validUntil,
    daysRemaining: Math.max(0, Math.ceil((Date.parse(grant.validUntil) - now.getTime()) / DAY_MS)),
    consentVersion: grant.consentVersion,
    policyHash: grant.policyHash,
    policy: grant.policy,
    eligibility: grant.eligibility
      ? {
          verifiedAt: grant.eligibility.verifiedAt,
          issuerDid: grant.eligibility.issuerDid,
          disclosedClaims: grant.eligibility.disclosedClaims,
          checks: grant.eligibility.checks,
          identity: grant.eligibility.identity
            ? { method: grant.eligibility.identity.method, provider: grant.eligibility.identity.provider, verifiedAt: grant.eligibility.identity.verifiedAt, resultHash: grant.eligibility.identity.resultHash }
            : null,
        }
      : null,
    studentConsent: grant.studentConsent ?? null,
    beneficiaryRef: grant.beneficiaryRef,
    ledger: grant.ledger,
    createdAt: grant.createdAt,
    updatedAt: grant.updatedAt,
    student: student
      ? {
          id: student.id,
          name: `${student.givenName} ${student.familyName}`,
          programme: student.programme,
          yearOfStudy: student.yearOfStudy,
        }
      : undefined,
  };
}

export function transactionView(txn, audience, student) {
  return {
    id: txn.id,
    grantId: txn.grantId,
    status: txn.status,
    merchant: txn.merchant,
    amountPaise: txn.amountPaise,
    category: txn.category,
    note: txn.note ?? null,
    decision: {
      outcome: txn.decision.record.outcome,
      summary: txn.decision.summary,
      reasons: txn.decision.record.reasons,
      risk: txn.decision.risk,
      riskUnavailableReason: txn.decision.riskUnavailableReason ?? null,
      consentVersion: txn.decision.record.consentVersion,
      decidedAt: txn.decision.record.decidedAt,
      decisionHash: txn.decision.decisionHash,
      ledgerTxId: txn.decision.ledgerTxId,
    },
    review: txn.review
      ? {
          outcome: txn.review.outcome,
          note: txn.review.note,
          reviewedAt: txn.review.reviewedAt,
          reviewedBy:
            txn.review.reviewerUserId === 'system'
              ? 'TruSpend (automatic)'
              : audience === 'institution'
                ? txn.review.reviewerUserId
                : 'Grants office',
          ledgerTxId: txn.review.ledgerTxId,
        }
      : null,
    payment: txn.payment ?? null,
    createdAt: txn.createdAt,
    updatedAt: txn.updatedAt,
    student: audience === 'institution' && student ? { id: student.id, name: `${student.givenName} ${student.familyName}` } : undefined,
  };
}
