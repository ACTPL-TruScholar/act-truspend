import { CATEGORY_LABELS, GRANT_CATEGORIES } from '../domain/categories.js';
import { hashRecord, sha256Hex } from '../lib/canonical.js';
import { notFound } from '../lib/errors.js';
import { formatDateIst, formatInr } from '../lib/format.js';
import { LedgerError } from '../ledger/types.js';

/**
 * Audit and transparency views. Everything here is either ledger data (no personal data by
 * design) or aggregates, so sponsors and auditors can verify grant use without seeing students.
 */
export class AuditService {
  store;
  ledger;

  constructor(store, ledger) {
    this.store = store;
    this.ledger = ledger;
  }

  async summary(scope) {
    const grants = await this.grantsInScope(scope);
    const txns = await this.store.find('transactions', { grantId: { $in: grants.map((g) => g.id) } });
    const completed = txns.filter((t) => t.status === 'COMPLETED');
    const byStatus = {};
    for (const g of grants) byStatus[g.status] = (byStatus[g.status] ?? 0) + 1;
    const decisions = { APPROVED: 0, FLAGGED: 0, APPROVAL_REQUIRED: 0, REJECTED: 0 };
    for (const t of txns) decisions[t.decision.record.outcome]++;
    const programmes = new Map();
    for (const g of grants) {
      const p = programmes.get(g.programRef) ?? { programName: g.programName, grants: 0, committedPaise: 0, utilisedPaise: 0 };
      p.grants++;
      p.committedPaise += g.amountPaise;
      p.utilisedPaise += g.utilisedPaise;
      programmes.set(g.programRef, p);
    }
    const sum = (f) => grants.reduce((s, g) => s + f(g), 0);
    return {
      grants: { total: grants.length, byStatus },
      committedPaise: sum((g) => g.amountPaise),
      utilisedPaise: sum((g) => g.utilisedPaise),
      heldPaise: sum((g) => g.heldPaise),
      availablePaise: sum((g) => (g.status === 'ACTIVE' ? g.amountPaise - g.utilisedPaise - g.heldPaise : 0)),
      byCategory: GRANT_CATEGORIES.map((category) => {
        const inCategory = completed.filter((t) => t.category === category);
        // A grant's amount is shared by its purposes, so this is the most each purpose may use, not a split.
        const allowing = grants.filter((g) => g.policy.permittedCategories.includes(category));
        return {
          category,
          label: CATEGORY_LABELS[category],
          utilisedPaise: inCategory.reduce((s, t) => s + t.amountPaise, 0),
          count: inCategory.length,
          grantedPaise: allowing.reduce((s, g) => s + Math.min(g.amountPaise, g.policy.categoryLimitsPaise?.[category] ?? g.amountPaise), 0),
          grants: allowing.length,
        };
      }),
      decisions,
      reviews: {
        pending: txns.filter((t) => t.status === 'PENDING_REVIEW').length,
        approved: txns.filter((t) => t.review?.outcome === 'APPROVED').length,
        rejected: txns.filter((t) => t.review?.outcome === 'REJECTED').length,
      },
      payments: {
        completed: completed.length,
        failed: txns.filter((t) => t.status === 'PAYMENT_FAILED').length,
      },
      programmes: [...programmes.entries()].map(([programRef, p]) => ({ programRef, ...p })),
    };
  }

  async events(filter, scope) {
    const grantIds = new Set((await this.grantsInScope(scope)).map((g) => g.id));
    const events = await this.ledger.listEvents({ ...filter, limit: Math.min(filter.limit ?? 200, 500) });
    // Issuer registry events have no grant and are public trust anchors.
    return events.filter((e) => e.grantId === null || grantIds.has(e.grantId));
  }

  async blocks(limit) {
    return this.ledger.listBlocks(limit);
  }

  async integrity() {
    return this.ledger.verifyIntegrity();
  }

  /** Recomputes every off-chain hash for a payment and compares it with DRUNIX. */
  async verifyTransaction(txnRef, scope) {
    const txn = await this.store.get('transactions', txnRef);
    if (!txn || !scope.institutionIds.includes(txn.institutionId)) throw notFound('Transaction not found');
    const onChain = await this.ledger.query('GetDecision', txnRef).catch((err) => {
      if (err instanceof LedgerError && err.code === 'NOT_FOUND') return null;
      throw err;
    });
    const checks = [];
    const check = (id, label, passed, detail) => checks.push({ id, label, passed, detail });

    const recomputed = hashRecord(txn.decision.record);
    check(
      'anchored',
      'Decision recorded on DRUNIX',
      onChain !== null,
      onChain ? `Decided on ${formatDateIst(onChain.decidedAt)}` : 'No ledger record found for this transaction',
    );
    if (onChain) {
      check(
        'decisionHash',
        'Decision record integrity',
        recomputed === onChain.decisionHash,
        recomputed === onChain.decisionHash
          ? `SHA-256 ${recomputed.slice(0, 16)}… matches the ledger`
          : 'Off-chain decision record does not match the ledger hash',
      );
      const fieldsMatch =
        onChain.grantId === txn.grantId &&
        onChain.amountPaise === txn.amountPaise &&
        onChain.category === txn.category &&
        onChain.decision === txn.decision.record.outcome;
      check('fields', 'Amount, category and outcome', fieldsMatch, fieldsMatch ? 'Match the ledger' : 'Differ from the ledger');
      if (txn.review) {
        const reviewMatches = onChain.review?.outcome === txn.review.outcome && onChain.review.noteHash === sha256Hex(txn.review.note);
        check(
          'review',
          'Review decision',
          reviewMatches,
          reviewMatches ? `${txn.review.outcome} review matches the ledger, including the note hash` : 'Review differs from the ledger',
        );
      }
      if (txn.payment?.status === 'SUCCESS') {
        const refHash = sha256Hex(`${txn.payment.rrn}:${txn.payment.upiTxnId}`);
        const utilisationMatches = onChain.utilisation?.paymentRefHash === refHash && onChain.utilisation.amountPaise === txn.amountPaise;
        check(
          'utilisation',
          'Utilisation and UPI reference',
          utilisationMatches,
          utilisationMatches
            ? `Utilisation recorded; balance after payment ${formatInr(onChain.utilisation.balanceAfterPaise)}`
            : 'Utilisation is missing or differs from the ledger',
        );
      }
    }
    return {
      txnRef,
      grantId: txn.grantId,
      verified: checks.every((c) => c.passed),
      checks,
      offChain: { decisionRecord: txn.decision.record, recomputedHash: recomputed },
      onChain,
    };
  }

  /** On-chain state and history for a grant, reconciled with the off-chain record. */
  async grantLedger(grantId, scope) {
    const grant = await this.store.get('grants', grantId);
    if (!grant || !scope.institutionIds.includes(grant.institutionId)) throw notFound('Grant not found');
    const [onChain, history, decisions] = await Promise.all([
      this.ledger.query('GetGrant', grantId),
      this.ledger.query('GetGrantHistory', grantId),
      this.ledger.query('ListDecisionsByGrant', grantId),
    ]);
    const checks = [
      {
        id: 'policyHash',
        label: 'Consent policy',
        passed: onChain.consentPolicyHash === hashRecord(grant.policy) && onChain.consentVersion === grant.consentVersion,
        detail: `Version ${onChain.consentVersion} on the ledger; off-chain policy hash ${onChain.consentPolicyHash === hashRecord(grant.policy) ? 'matches' : 'does not match'}`,
      },
      {
        id: 'utilisation',
        label: 'Utilised amount',
        passed: onChain.utilisedPaise === grant.utilisedPaise,
        detail: `Ledger ${formatInr(onChain.utilisedPaise)}, off-chain ${formatInr(grant.utilisedPaise)}`,
      },
      {
        id: 'status',
        label: 'Grant status',
        passed: onChain.status === grant.status,
        detail: `Ledger ${onChain.status}, off-chain ${grant.status}`,
      },
    ];
    return { grantId, onChain, history, decisions, checks, verified: checks.every((c) => c.passed) };
  }

  async grantsInScope(scope) {
    return this.store.find('grants', { institutionId: { $in: scope.institutionIds } });
  }
}
