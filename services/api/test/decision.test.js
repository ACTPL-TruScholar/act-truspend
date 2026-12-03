import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateConsent } from '../src/consent/engine.js';
import { buildPolicy, defaultSpendingRules, spendingRulesSchema } from '../src/consent/policy.js';
import { decide, ledgerReasonCodes } from '../src/decision/engine.js';

const institution = {
  id: 'INST-T',
  name: 'Test Institute',
  shortName: 'TI',
  issuerDid: 'did:web:ti.test',
  disbursementVpa: 'ti@demobank',
  sponsorName: 'Sponsor',
};
const policy = buildPolicy(defaultSpendingRules(), institution);
const NOW = new Date('2026-06-01T06:00:00.000Z');

const grant = (overrides = {}) => ({
  id: 'GRANT-T1',
  institutionId: 'INST-T',
  studentId: 'STU-1',
  programName: 'Learning Grant',
  programRef: 'PRG-LG',
  beneficiaryRef: 'a'.repeat(64),
  amountPaise: 10_000_00,
  utilisedPaise: 0,
  heldPaise: 0,
  validFrom: '2026-01-01T00:00:00.000Z',
  validUntil: '2026-07-01T00:00:00.000Z',
  status: 'ACTIVE',
  consentVersion: 1,
  policy,
  policyHash: 'b'.repeat(64),
  createdAt: '2026-01-01T00:00:00.000Z',
  createdBy: 'USR-1',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ledger: { createdTxId: 'tx' },
  ...overrides,
});

const verifiedCourse = {
  id: 'MER-COURSE',
  name: 'Course Co',
  vpa: 'course@demoupi',
  mcc: '8299',
  category: 'ONLINE_COURSE',
  verified: true,
  registeredDays: 900,
};

function evaluate(overrides = {}) {
  return evaluateConsent({
    grant: grant(),
    policy,
    now: NOW,
    amountPaise: 2_000_00,
    category: 'ONLINE_COURSE',
    merchant: verifiedCourse,
    credentialStatus: 'ACTIVE',
    history: [],
    ...overrides,
  });
}

const effects = (reasons, effect) => reasons.filter((r) => r.effect === effect).map((r) => r.code);

const risk = (score) => ({
  assessment: {
    risk_score: score,
    risk_level: score >= 60 ? 'HIGH' : score >= 30 ? 'MEDIUM' : 'LOW',
    signals: [],
    anomaly: { score: 0.1, is_anomalous: false, points: 0, contributors: [] },
    summary: 'Test.',
    model_version: 'test',
    assessed_at: NOW.toISOString(),
  },
});

describe('programmable consent', () => {
  it('passes a ₹2,000 course payment at a verified merchant', () => {
    const reasons = evaluate();
    assert.deepEqual(effects(reasons, 'REJECT'), []);
    assert.deepEqual(effects(reasons, 'APPROVAL'), []);
    assert.ok(effects(reasons, 'PASS').includes('CATEGORY_PERMITTED'));
  });

  it('rejects purposes and merchants outside the grant', () => {
    const electronics = { ...verifiedCourse, id: 'MER-E', mcc: '5732', category: 'ELECTRONICS' };
    assert.deepEqual(effects(evaluate({ merchant: electronics }), 'REJECT'), ['MERCHANT_PURPOSE_MISMATCH']);
    const narrow = { ...policy, permittedCategories: ['BOOKS'] };
    assert.ok(effects(evaluate({ policy: narrow }), 'REJECT').includes('CATEGORY_NOT_PERMITTED'));
    const blocked = { ...policy, blockedMerchantIds: ['MER-COURSE'] };
    assert.deepEqual(effects(evaluate({ policy: blocked }), 'REJECT'), ['MERCHANT_BLOCKED']);
  });

  it('enforces amount, balance, category and daily limits', () => {
    assert.deepEqual(effects(evaluate({ amountPaise: 6_000_00 }), 'REJECT'), ['EXCEEDS_TRANSACTION_LIMIT']);
    assert.deepEqual(effects(evaluate({ grant: grant({ utilisedPaise: 9_000_00 }) }), 'REJECT'), ['INSUFFICIENT_BALANCE']);
    assert.deepEqual(effects(evaluate({ grant: grant({ utilisedPaise: 7_000_00, heldPaise: 2_000_00 }) }), 'REJECT'), [
      'INSUFFICIENT_BALANCE',
    ]);

    const bookPurchase = { category: 'BOOKS', amountPaise: 2_500_00, status: 'COMPLETED', createdAt: '2026-05-01T00:00:00.000Z' };
    const books = evaluate({
      category: 'BOOKS',
      amountPaise: 1_000_00,
      merchant: { ...verifiedCourse, category: 'BOOKS' },
      history: [bookPurchase],
    });
    assert.deepEqual(effects(books, 'REJECT'), ['CATEGORY_LIMIT_EXCEEDED']);

    const today = Array.from({ length: 5 }, () => ({
      category: 'EXAM_FEE',
      amountPaise: 100,
      status: 'COMPLETED',
      createdAt: NOW.toISOString(),
    }));
    assert.deepEqual(effects(evaluate({ history: today }), 'REJECT'), ['DAILY_LIMIT_REACHED']);
  });

  it('rejects when the grant is inactive, expired or the credential is revoked', () => {
    assert.deepEqual(effects(evaluate({ grant: grant({ status: 'SUSPENDED' }) }), 'REJECT'), ['GRANT_NOT_ACTIVE']);
    assert.deepEqual(effects(evaluate({ now: new Date('2026-07-02T00:00:00.000Z') }), 'REJECT'), ['GRANT_EXPIRED']);
    assert.deepEqual(effects(evaluate({ credentialStatus: 'REVOKED' }), 'REJECT'), ['CREDENTIAL_REVOKED']);
  });

  it('routes large, approval-only and unverified-merchant payments for approval', () => {
    assert.deepEqual(effects(evaluate({ amountPaise: 4_000_00 }), 'APPROVAL'), ['ABOVE_APPROVAL_THRESHOLD']);
    assert.deepEqual(
      effects(evaluate({ category: 'LEARNING_RESOURCES', merchant: { ...verifiedCourse, category: 'LEARNING_RESOURCES' } }), 'APPROVAL'),
      ['CATEGORY_REQUIRES_APPROVAL'],
    );
    assert.deepEqual(effects(evaluate({ merchant: { ...verifiedCourse, verified: false } }), 'APPROVAL'), ['MERCHANT_UNVERIFIED']);
    const unknown = {
      id: null,
      name: 'Unregistered payee',
      vpa: 'x@upi',
      mcc: null,
      category: null,
      verified: false,
      registeredDays: null,
    };
    assert.deepEqual(effects(evaluate({ merchant: unknown }), 'APPROVAL'), ['MERCHANT_UNREGISTERED']);
    const strict = { ...policy, merchantRule: 'VERIFIED_ONLY' };
    assert.deepEqual(effects(evaluate({ policy: strict, merchant: unknown }), 'REJECT'), ['MERCHANT_NOT_VERIFIED']);
  });

  it('validates institution-supplied rules', () => {
    assert.equal(spendingRulesSchema.safeParse(defaultSpendingRules()).success, true);
    const bad = { ...defaultSpendingRules(), approvalRequiredCategories: ['BOOKS'], permittedCategories: ['ONLINE_COURSE'] };
    assert.equal(spendingRulesSchema.safeParse(bad).success, false);
    assert.equal(spendingRulesSchema.safeParse({ ...defaultSpendingRules(), riskApprovalThreshold: 70 }).success, false);
    assert.equal(spendingRulesSchema.safeParse({ ...defaultSpendingRules(), extra: true }).success, false);
  });
});

describe('decision engine', () => {
  it('approves low-risk payments that satisfy the rules', () => {
    const result = decide(evaluate(), risk(10), policy);
    assert.equal(result.outcome, 'APPROVED');
  });

  it('routes medium risk for approval and flags high risk', () => {
    assert.equal(decide(evaluate(), risk(45), policy).outcome, 'APPROVAL_REQUIRED');
    const flagged = decide(evaluate(), risk(75), policy);
    assert.equal(flagged.outcome, 'FLAGGED');
    assert.match(flagged.summary, /risk score 75\/100/);
  });

  it('never lets AI-Powered Risk Intelligence override a rule rejection', () => {
    assert.equal(decide(evaluate({ amountPaise: 6_000_00 }), risk(0), policy).outcome, 'REJECTED');
  });

  it('fails safe when AI-Powered Risk Intelligence is unavailable', () => {
    const result = decide(evaluate(), { unavailable: 'down' }, policy);
    assert.equal(result.outcome, 'APPROVAL_REQUIRED');
    assert.ok(result.reasons.some((r) => r.code === 'RISK_ASSESSMENT_UNAVAILABLE'));
  });

  it('orders ledger reason codes by significance', () => {
    const result = decide(evaluate({ amountPaise: 4_000_00 }), risk(75), policy);
    const codes = ledgerReasonCodes(result.reasons);
    assert.equal(codes[0], 'RISK_FLAGGED');
    assert.ok(codes.indexOf('ABOVE_APPROVAL_THRESHOLD') < codes.indexOf('CATEGORY_PERMITTED'));
  });
});
