import { availablePaise, evaluateConsent } from '../consent/engine.js';
import { decide, ledgerReasonCodes } from '../decision/engine.js';
import { buildAssessmentRequest } from '../guardian/features.js';
import { hashRecord, sha256Hex } from '../lib/canonical.js';
import { conflict, notFound, serviceUnavailable } from '../lib/errors.js';
import { newId } from '../lib/ids.js';
import { logger } from '../lib/logger.js';
import { LedgerError } from '../ledger/types.js';

const STATUS_FOR_OUTCOME = {
  APPROVED: 'PROCESSING',
  FLAGGED: 'PENDING_REVIEW',
  APPROVAL_REQUIRED: 'PENDING_REVIEW',
  REJECTED: 'REJECTED',
};

/**
 * The payment journey: validate against consent rules → AI-Powered Risk Intelligence → decision on DRUNIX →
 * UPI payment → utilisation on DRUNIX. Work for one grant is serialised by the grant lock.
 */
export class PaymentService {
  d;

  constructor(deps) {
    this.d = deps;
  }

  async listForGrant(grantId) {
    return this.d.store.find('transactions', { grantId }, { sort: { createdAt: -1 } });
  }

  async listForInstitution(institutionId, { limit } = {}) {
    return this.d.store.find('transactions', { institutionId }, { sort: { createdAt: -1 }, limit });
  }

  /** Oldest first, so the longest-waiting payment is reviewed first. */
  async pendingReviews(institutionId) {
    return this.d.store.find('transactions', { institutionId, status: 'PENDING_REVIEW' }, { sort: { createdAt: 1 } });
  }

  /** Grant rules, then AI-Powered Risk Intelligence, then the decision. Reads only: nothing is stored, recorded or paid. */
  async evaluate(grant, input, now, txnRef) {
    const merchant = await this.d.merchants.resolve(input.merchantVpa, now);
    const history = await this.listForGrant(grant.id);
    const credentialStatus = grant.eligibility
      ? await this.d.verifier.credentialStatus(
          grant.eligibility.issuerDid,
          grant.eligibility.statusListUrl,
          grant.eligibility.statusListIndex,
        )
      : 'UNKNOWN';

    const consentReasons = evaluateConsent({
      grant,
      policy: grant.policy,
      now,
      amountPaise: input.amountPaise,
      category: input.category,
      merchant,
      credentialStatus,
      history,
    });

    // AI-Powered Risk Intelligence is consulted only when the rules allow the payment; rejections are final.
    let risk = null;
    let riskUnavailableReason;
    if (!consentReasons.some((r) => r.effect === 'REJECT')) {
      const outcome = await this.d.guardian.assess(
        buildAssessmentRequest({ txnRef, amountPaise: input.amountPaise, category: input.category, merchant, grant, history, now }),
      );
      if (outcome.ok) risk = { assessment: outcome.assessment };
      else {
        riskUnavailableReason = outcome.reason;
        risk = { unavailable: outcome.reason };
      }
    }

    const decision = decide(consentReasons, risk, grant.policy);
    const assessment = risk && 'assessment' in risk ? risk.assessment : null;
    return { merchant, decision, assessment, riskUnavailableReason };
  }

  /**
   * What would happen if the student paid now, so they can confirm first. Nothing is recorded on
   * DRUNIX and no money moves; the payment itself evaluates everything again.
   */
  async preview(actor, grantId, input) {
    const grant = await this.d.grants.getForStudent(actor, grantId);
    const now = this.d.clock();
    const { merchant, decision, assessment, riskUnavailableReason } = await this.evaluate(grant, input, now, newId('TXN', 10));
    return {
      outcome: decision.outcome,
      summary: decision.summary,
      reasons: decision.reasons,
      risk: assessment,
      riskUnavailableReason: riskUnavailableReason ?? null,
      merchant: { name: merchant.name ?? null, vpa: merchant.vpa, verified: Boolean(merchant.verified) },
      amountPaise: input.amountPaise,
      category: input.category,
    };
  }

  async initiate(actor, grantId, input) {
    await this.d.grants.getForStudent(actor, grantId);
    return this.d.mutex.run(grantId, async () => {
      let grant = await this.d.grants.expireIfDueLocked(grantId);
      const now = this.d.clock();
      const txnRef = newId('TXN', 10);
      const evaluated = await this.evaluate(grant, input, now, txnRef);
      const { merchant, assessment, riskUnavailableReason } = evaluated;
      let { decision } = evaluated;
      const makeRecord = (d) => ({
        txnRef,
        grantId,
        amountPaise: input.amountPaise,
        category: input.category,
        merchantId: merchant.id ?? 'UNREGISTERED',
        merchantVpa: merchant.vpa,
        outcome: d.outcome,
        reasons: d.reasons,
        riskScore: assessment?.risk_score ?? null,
        riskModelVersion: assessment?.model_version ?? null,
        consentVersion: grant.consentVersion,
        policyHash: grant.policyHash,
        decidedAt: now.toISOString(),
      });

      let record = makeRecord(decision);
      let tx;
      try {
        tx = await this.d.ledger.submit('RecordDecision', ledgerDecisionInput(record));
      } catch (err) {
        // The ledger is authoritative: if it refuses an approval, record the payment as rejected instead.
        if (
          !(err instanceof LedgerError) ||
          decision.outcome !== 'APPROVED' ||
          !['INSUFFICIENT_BALANCE', 'GRANT_EXPIRED', 'INVALID_STATE'].includes(err.code)
        ) {
          throw ledgerFailure(err);
        }
        decision = {
          outcome: 'REJECTED',
          reasons: [
            ...decision.reasons,
            { code: 'LEDGER_REJECTED', source: 'SYSTEM', effect: 'REJECT', message: `DRUNIX rejected the payment: ${err.detail}.` },
          ],
          summary: `DRUNIX rejected the payment: ${err.detail}.`,
        };
        record = makeRecord(decision);
        tx = await this.d.ledger.submit('RecordDecision', ledgerDecisionInput(record)).catch((e) => {
          throw ledgerFailure(e);
        });
      }

      const status = STATUS_FOR_OUTCOME[decision.outcome];
      let txn = await this.d.store.insert('transactions', {
        id: txnRef,
        grantId,
        studentId: grant.studentId,
        institutionId: grant.institutionId,
        merchant,
        amountPaise: input.amountPaise,
        category: input.category,
        note: input.note,
        status,
        decision: {
          record,
          summary: decision.summary,
          risk: assessment,
          riskUnavailableReason,
          decisionHash: hashRecord(record),
          ledgerTxId: tx.txId,
        },
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      });
      if (status === 'PENDING_REVIEW') {
        grant = await this.d.store.update('grants', grantId, (g) => ({ ...g, heldPaise: g.heldPaise + input.amountPaise }));
      }
      logger.info('Payment decided', { txnRef, grantId, outcome: decision.outcome, riskScore: record.riskScore, txId: tx.txId });

      if (status === 'PROCESSING') txn = await this.execute(txn, grant);
      return txn;
    });
  }

  async review(actor, txnRef, input) {
    const existing = await this.d.store.get('transactions', txnRef);
    if (!existing || existing.institutionId !== actor.institutionId) throw notFound('Transaction not found');
    return this.d.mutex.run(existing.grantId, async () => {
      // Expiry may itself cancel pending reviews, so read the transaction afterwards.
      let grant = await this.d.grants.expireIfDueLocked(existing.grantId);
      const txn = await this.d.store.get('transactions', txnRef);
      if (txn.status !== 'PENDING_REVIEW') throw conflict('This transaction is not awaiting review');

      if (input.outcome === 'APPROVED') {
        const now = this.d.clock().getTime();
        if (grant.status !== 'ACTIVE') throw conflict(`The grant is ${grant.status.toLowerCase()}, so this payment can only be rejected`);
        if (now >= Date.parse(grant.validUntil)) throw conflict('The grant has expired, so this payment can only be rejected');
        // This payment's own hold is already reserved, so add it back before comparing.
        if (txn.amountPaise > availablePaise(grant) + txn.amountPaise)
          throw conflict('The grant balance is no longer sufficient for this payment');
        if (grant.eligibility) {
          const status = await this.d.verifier.credentialStatus(
            grant.eligibility.issuerDid,
            grant.eligibility.statusListUrl,
            grant.eligibility.statusListIndex,
          );
          if (status === 'REVOKED')
            throw conflict("The student's eligibility credential has been revoked, so this payment can only be rejected");
        }
      }

      const tx = await this.d.ledger
        .submit('RecordReview', {
          txnRef,
          outcome: input.outcome,
          reviewerRef: this.d.pseudonyms.reviewerRef(actor.id),
          noteHash: sha256Hex(input.note),
        })
        .catch((e) => {
          throw ledgerFailure(e);
        });
      grant = await this.d.store.update('grants', txn.grantId, (g) => ({ ...g, heldPaise: Math.max(0, g.heldPaise - txn.amountPaise) }));
      const reviewedAt = tx.timestamp;
      let updated = await this.d.store.update('transactions', txnRef, (t) => ({
        ...t,
        status: input.outcome === 'APPROVED' ? 'PROCESSING' : 'REJECTED',
        review: { outcome: input.outcome, reviewerUserId: actor.id, note: input.note, reviewedAt, ledgerTxId: tx.txId },
        updatedAt: reviewedAt,
      }));
      logger.info('Payment reviewed', { txnRef, outcome: input.outcome, actor: actor.id, txId: tx.txId });
      if (input.outcome === 'APPROVED') updated = await this.execute(updated, grant);
      return updated;
    });
  }

  /** Rejects every payment awaiting review on a grant that is closing. Caller must hold the grant lock. */
  async cancelPendingReviewsLocked(grantId, reason) {
    const pending = await this.d.store.find('transactions', { grantId, status: 'PENDING_REVIEW' });
    for (const txn of pending) {
      const tx = await this.d.ledger.submit('RecordReview', {
        txnRef: txn.id,
        outcome: 'REJECTED',
        reviewerRef: 'system:truspend',
        noteHash: sha256Hex(reason),
      });
      await this.d.store.update('grants', grantId, (g) => ({ ...g, heldPaise: Math.max(0, g.heldPaise - txn.amountPaise) }));
      await this.d.store.update('transactions', txn.id, (t) => ({
        ...t,
        status: 'REJECTED',
        review: { outcome: 'REJECTED', reviewerUserId: 'system', note: reason, reviewedAt: tx.timestamp, ledgerTxId: tx.txId },
        updatedAt: tx.timestamp,
      }));
    }
  }

  /** Sends an approved payment over the rail and records utilisation. Caller must hold the grant lock. */
  async execute(txn, grant) {
    const institution = await this.d.store.get('institutions', grant.institutionId);
    const result = await this.d.rail.pay({
      txnRef: txn.id,
      payerVpa: institution.disbursementVpa,
      payeeVpa: txn.merchant.vpa,
      amountPaise: txn.amountPaise,
      note: `${grant.programName} ${txn.id}`.slice(0, 50),
    });

    if (result.status === 'FAILED') {
      logger.warn('UPI payment failed', { txnRef: txn.id, reason: result.failureReason });
      return await this.d.store.update('transactions', txn.id, (t) => ({
        ...t,
        status: 'PAYMENT_FAILED',
        payment: {
          rail: 'UPI_SIMULATED',
          status: 'FAILED',
          payerVpa: institution.disbursementVpa,
          payeeVpa: t.merchant.vpa,
          completedAt: result.completedAt,
          failureReason: result.failureReason,
        },
        updatedAt: result.completedAt,
      }));
    }

    const paymentRefHash = sha256Hex(`${result.rrn}:${result.upiTxnId}`);
    let ledgerTxId;
    let utilisedPaise = grant.utilisedPaise + txn.amountPaise;
    try {
      const tx = await this.d.ledger.submit('RecordUtilisation', { txnRef: txn.id, paymentRefHash });
      ledgerTxId = tx.txId;
      utilisedPaise = tx.result.grant.utilisedPaise;
    } catch (err) {
      // Money has moved; never lose that fact. Flag the record for reconciliation with the ledger.
      logger.error('Payment settled but utilisation was not recorded on DRUNIX; reconciliation required', {
        txnRef: txn.id,
        error: err.message,
      });
    }
    await this.d.store.update('grants', grant.id, (g) => ({ ...g, utilisedPaise, updatedAt: result.completedAt }));
    return await this.d.store.update('transactions', txn.id, (t) => ({
      ...t,
      status: 'COMPLETED',
      payment: {
        rail: 'UPI_SIMULATED',
        status: 'SUCCESS',
        payerVpa: institution.disbursementVpa,
        payeeVpa: t.merchant.vpa,
        rrn: result.rrn,
        upiTxnId: result.upiTxnId,
        completedAt: result.completedAt,
        paymentRefHash,
        ledgerTxId,
      },
      updatedAt: result.completedAt,
    }));
  }
}

function ledgerDecisionInput(record) {
  return {
    txnRef: record.txnRef,
    grantId: record.grantId,
    amountPaise: record.amountPaise,
    category: record.category,
    merchantId: record.merchantId,
    decision: record.outcome,
    riskScore: record.riskScore,
    reasonCodes: ledgerReasonCodes(record.reasons),
    decisionHash: hashRecord(record),
  };
}

function ledgerFailure(err) {
  if (err instanceof LedgerError && err.code === 'UNAVAILABLE') {
    return serviceUnavailable('DRUNIX is unavailable, so the payment cannot be authorised. Please try again shortly.');
  }
  return err;
}
