import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { defaultSpendingRules } from '../src/consent/policy.js';
import { closeTestDatabase, startHarness, verifyEligibility } from './helpers.js';

after(closeTestDatabase);

describe('TruSpend API end to end', () => {
  let h;
  let admin;
  let ananya;
  let auditor;
  let grantId;

  before(async () => {
    h = await startHarness();
    admin = await h.login('admin.dit');
    ananya = await h.login('ananya');
    auditor = await h.login('auditor');
    grantId = (await ananya.get('/api/student/overview')).body.grants[0].id;
  });
  after(() => h.close());

  const pay = (vpa, amountPaise, category = 'ONLINE_COURSE') =>
    ananya.post(`/api/student/grants/${grantId}/payments`, { merchantVpa: vpa, amountPaise, category });

  it('reports the ledger, database and AI-Powered Risk Intelligence as reachable', async () => {
    const health = await (await fetch(`${h.baseUrl}/api/health`)).json();
    assert.equal(health.status, 'ok');
    assert.equal(health.ledger.reachable, true);
    assert.equal(health.database.reachable, true);
    assert.equal(health.guardianAi.reachable, true);
  });

  it('rejects bad credentials, missing sessions and wrong roles', async () => {
    const res = await fetch(`${h.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'ananya', password: 'wrong' }),
    });
    assert.equal(res.status, 401);
    assert.equal((await fetch(`${h.baseUrl}/api/student/overview`)).status, 401);
    assert.equal((await ananya.get('/api/institution/grants')).status, 403);
    assert.equal((await auditor.get('/api/student/overview')).status, 403);
  });

  it('refuses compressed request bodies instead of decompressing them', async () => {
    const { gzipSync } = await import('node:zlib');
    for (const body of [gzipSync('{"username":"ananya"}'), Buffer.from('\x1f\x8b\x08\x00not-gzip', 'latin1')]) {
      const res = await fetch(`${h.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'content-encoding': 'gzip' },
        body,
      });
      assert.equal(res.status, 415);
      assert.equal((await res.json()).error.code, 'UNSUPPORTED_MEDIA_TYPE');
    }
    assert.equal((await fetch(`${h.baseUrl}/api/health`)).status, 200);
  });

  it('refuses payments before eligibility is verified', async () => {
    const res = await pay('learnsphere@demoupi', 2_000_00);
    assert.equal(res.status, 201);
    assert.equal(res.body.transaction.decision.outcome, 'REJECTED');
    assert.ok(res.body.transaction.decision.reasons.some((r) => r.code === 'GRANT_NOT_ACTIVE'));
  });

  it('activates the grant after minimum-disclosure verification and consent', async () => {
    const res = await verifyEligibility(ananya, grantId);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.grant.status, 'ACTIVE');
    assert.deepEqual(res.body.grant.eligibility.disclosedClaims, { enrolmentStatus: 'ACTIVE', learningGrantEligible: true });
    const onChain = await h.ctx.ledger.query('GetGrant', grantId);
    assert.equal(onChain.status, 'ACTIVE');
    assert.equal(onChain.eligibility.identityCheck.method, 'AADHAAR_OVSE');
    // Nothing personal on the ledger.
    const chain = JSON.stringify(await h.ctx.ledger.listEvents());
    for (const pii of ['Ananya', 'Rao', 'STU-1001', 'ananya.rao', '2005-03-14']) assert.ok(!chain.includes(pii), `ledger contains ${pii}`);
  });

  it('previews a payment without recording or paying it', async () => {
    const preview = (vpa, amountPaise, category = 'ONLINE_COURSE') =>
      ananya.post(`/api/student/grants/${grantId}/payments/preview`, { merchantVpa: vpa, amountPaise, category });
    const eventsBefore = (await h.ctx.ledger.listEvents()).length;
    const txnsBefore = (await h.ctx.payments.listForGrant(grantId)).length;

    const low = await preview('learnsphere@demoupi', 2_000_00);
    assert.equal(low.status, 200, JSON.stringify(low.body));
    assert.equal(low.body.preview.outcome, 'APPROVED');
    assert.equal(typeof low.body.preview.risk.risk_score, 'number');
    assert.equal(low.body.preview.merchant.verified, true);
    assert.equal((await preview('learnsphere@demoupi', 4_000_00)).body.preview.outcome, 'APPROVAL_REQUIRED');
    assert.equal((await preview('skillup.edu@demoupi', 1_200_00)).body.preview.outcome, 'FLAGGED');
    assert.equal((await preview('gadgetgalaxy@demoupi', 1_500_00)).body.preview.outcome, 'REJECTED');

    assert.equal((await h.ctx.ledger.listEvents()).length, eventsBefore);
    assert.equal((await h.ctx.payments.listForGrant(grantId)).length, txnsBefore);
    const grant = (await ananya.get(`/api/student/grants/${grantId}`)).body.grant;
    assert.equal(grant.availablePaise, 10_000_00);
    assert.equal(grant.heldPaise, 0);
    // Only the grant's own student may preview against it.
    const kabir = await h.login('kabir');
    assert.equal((await kabir.post(`/api/student/grants/${grantId}/payments/preview`, { merchantVpa: 'learnsphere@demoupi', amountPaise: 1_000_00, category: 'ONLINE_COURSE' })).status, 404);
  });

  it('reports the most each purpose may use across grants', async () => {
    const { byCategory, grants } = (await admin.get('/api/institution/overview')).body.summary;
    const books = byCategory.find((c) => c.category === 'BOOKS');
    const courses = byCategory.find((c) => c.category === 'ONLINE_COURSE');
    assert.equal(courses.grants, grants.total);
    assert.ok(books.grantedPaise > 0 && books.grantedPaise < courses.grantedPaise, 'the ₹3,000 books cap applies');
  });

  it('approves a ₹2,000 course payment and updates the balance to ₹8,000', async () => {
    const res = await pay('learnsphere@demoupi', 2_000_00);
    assert.equal(res.body.transaction.decision.outcome, 'APPROVED');
    assert.equal(res.body.transaction.status, 'COMPLETED');
    assert.match(res.body.transaction.payment.rrn, /^\d{12}$/);
    assert.equal(res.body.grant.availablePaise, 8_000_00);
    assert.equal((await h.ctx.ledger.query('GetGrant', grantId)).utilisedPaise, 2_000_00);
  });

  it('rejects non-education merchants and over-limit payments', async () => {
    assert.equal((await pay('gadgetgalaxy@demoupi', 1_500_00)).body.transaction.decision.outcome, 'REJECTED');
    assert.equal((await pay('learnsphere@demoupi', 6_000_00)).body.transaction.decision.outcome, 'REJECTED');
  });

  it('flags an unverified merchant and lets the institution approve it', async () => {
    const res = await pay('skillup.edu@demoupi', 1_200_00);
    assert.equal(res.body.transaction.decision.outcome, 'FLAGGED');
    assert.equal(res.body.transaction.status, 'PENDING_REVIEW');
    assert.equal(res.body.grant.heldPaise, 1_200_00);

    const queue = await admin.get('/api/institution/reviews');
    assert.equal(queue.body.reviews.length, 1);
    const reviewed = await admin.post(`/api/institution/transactions/${res.body.transaction.id}/review`, {
      outcome: 'APPROVED',
      note: 'Course confirmed with the provider by phone.',
    });
    assert.equal(reviewed.status, 200, JSON.stringify(reviewed.body));
    assert.equal(reviewed.body.transaction.status, 'COMPLETED');
    const grant = (await ananya.get(`/api/student/grants/${grantId}`)).body.grant;
    assert.equal(grant.heldPaise, 0);
    assert.equal(grant.availablePaise, 6_800_00);
  });

  it('routes a large exam fee for approval and records a rejection', async () => {
    const res = await pay('examboard@demoupi', 4_000_00, 'EXAM_FEE');
    assert.equal(res.body.transaction.decision.outcome, 'APPROVAL_REQUIRED');
    const reviewed = await admin.post(`/api/institution/transactions/${res.body.transaction.id}/review`, {
      outcome: 'REJECTED',
      note: 'Exam fee should be paid by the department.',
    });
    assert.equal(reviewed.body.transaction.status, 'REJECTED');
    const onChain = await h.ctx.ledger.query('GetDecision', res.body.transaction.id);
    assert.equal(onChain.review?.outcome, 'REJECTED');
    assert.equal(onChain.utilisation, null);
  });

  it('fails safe to approval when AI-Powered Risk Intelligence is unavailable', async () => {
    h.guardian.available = false;
    try {
      const res = await pay('codecraft@demoupi', 500_00);
      assert.equal(res.body.transaction.decision.outcome, 'APPROVAL_REQUIRED');
      assert.equal(res.body.transaction.decision.risk, null);
      await admin.post(`/api/institution/transactions/${res.body.transaction.id}/review`, { outcome: 'REJECTED', note: 'Retry later.' });
    } finally {
      h.guardian.available = true;
    }
  });

  it('records a failed UPI payment without utilising the grant', async () => {
    const before = (await ananya.get(`/api/student/grants/${grantId}`)).body.grant.utilisedPaise;
    const res = await pay('quizmaster@demoupi', 300_00);
    assert.equal(res.body.transaction.decision.outcome, 'APPROVED');
    assert.equal(res.body.transaction.status, 'PAYMENT_FAILED');
    assert.equal(res.body.grant.utilisedPaise, before);
  });

  it('lets the auditor verify every off-chain record against DRUNIX', async () => {
    const integrity = await auditor.get('/api/audit/integrity');
    assert.equal(integrity.body.verified, true);
    const txns = (await admin.get('/api/institution/transactions')).body.transactions;
    for (const t of txns) {
      const v = await auditor.get(`/api/audit/transactions/${t.id}/verify`);
      assert.equal(v.body.verified, true, `${t.id}: ${JSON.stringify(v.body.checks)}`);
    }
    const grantAudit = await auditor.get(`/api/audit/grants/${grantId}`);
    assert.equal(grantAudit.body.verified, true, JSON.stringify(grantAudit.body.checks));
    const summary = await auditor.get('/api/audit/summary');
    assert.equal(summary.body.summary.utilisedPaise, 3_200_00);
    assert.ok(!JSON.stringify(summary.body).includes('Ananya'));
  });

  it('rejects payments once the eligibility credential is revoked', async () => {
    const creds = (await admin.get('/api/institution/credentials')).body.credentials;
    const credential = creds.find((c) => c.studentId === 'STU-1001');
    await admin.post(`/api/institution/credentials/${credential.id}/revoke`, { reason: 'Enrolment suspended' });
    const res = await pay('learnsphere@demoupi', 500_00);
    assert.equal(res.body.transaction.decision.outcome, 'REJECTED');
    assert.ok(res.body.transaction.decision.reasons.some((r) => r.code === 'CREDENTIAL_REVOKED'));
  });

  it('versions the consent policy on DRUNIX', async () => {
    const rules = { ...defaultSpendingRules(), maxTransactionPaise: 4_000_00 };
    const res = await admin.put(`/api/institution/grants/${grantId}/policy`, { rules });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.grant.consentVersion, 2);
    assert.equal((await h.ctx.ledger.query('GetGrant', grantId)).consentVersion, 2);
  });

  it('does not let a student see another student’s grant', async () => {
    const kabir = await h.login('kabir');
    assert.equal((await kabir.get(`/api/student/grants/${grantId}`)).status, 404);
  });
});

describe('eligibility failures', () => {
  let h;
  after(() => h.close());

  it('keeps the grant pending when the student is not eligible', async () => {
    h = await startHarness();
    const admin = await h.login('admin.dit');
    const created = await admin.post('/api/institution/grants', {
      studentId: 'STU-1003',
      programName: 'Learning Grant 2026',
      amountPaise: 10_000_00,
      validityMonths: 6,
      rules: defaultSpendingRules(),
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const meera = await h.login('meera');
    const res = await verifyEligibility(meera, created.body.grant.id);
    assert.equal(res.status, 422);
    assert.equal(res.body.error.code, 'ELIGIBILITY_NOT_VERIFIED');
    const failedChecks = res.body.error.details.verification.checks.filter((c) => !c.passed).map((c) => c.id);
    assert.deepEqual(failedChecks, ['requiredClaims']);
    assert.equal((await h.ctx.ledger.query('GetGrant', created.body.grant.id)).status, 'PENDING_ELIGIBILITY');
  });

  it('accepts each verification challenge only once', async () => {
    const kabir = await h.login('kabir');
    const created = await (
      await h.login('admin.dit')
    ).post('/api/institution/grants', {
      studentId: 'STU-1002',
      programName: 'Learning Grant 2026',
      amountPaise: 10_000_00,
      validityMonths: 6,
      rules: defaultSpendingRules(),
    });
    const grantId = created.body.grant.id;
    const credentialId = (await kabir.get('/api/student/overview')).body.wallet.credentials[0].credentialId;
    const request = (await kabir.post(`/api/student/grants/${grantId}/eligibility/request`)).body;
    const submit = async () => {
      const presented = await kabir.post('/api/student/wallet/present', {
        credentialId,
        disclose: ['enrolmentStatus'],
        nonce: request.nonce,
        audience: request.audience,
      });
      return kabir.post(`/api/student/grants/${grantId}/eligibility/verify`, {
        challengeId: request.challengeId,
        presentation: presented.body.presentation,
        consentAccepted: true,
        termsHash: request.terms.hash,
      });
    };
    assert.equal((await submit()).body.error.code, 'ELIGIBILITY_NOT_VERIFIED');
    assert.equal((await submit()).body.error.code, 'CHALLENGE_INVALID');
  });

  it('closes the grant when the student withdraws consent', async () => {
    const ananya = await h.login('ananya');
    const grantId = (await ananya.get('/api/student/overview')).body.grants[0].id;
    await verifyEligibility(ananya, grantId);
    const pending = await ananya.post(`/api/student/grants/${grantId}/payments`, {
      merchantVpa: 'skillup.edu@demoupi',
      amountPaise: 1_000_00,
      category: 'ONLINE_COURSE',
    });
    assert.equal(pending.body.transaction.status, 'PENDING_REVIEW');
    const res = await ananya.post(`/api/student/grants/${grantId}/withdraw-consent`);
    assert.equal(res.body.grant.status, 'CLOSED');
    assert.equal(res.body.grant.heldPaise, 0);
    const txn = (await ananya.get(`/api/student/grants/${grantId}`)).body.transactions[0];
    assert.equal(txn.status, 'REJECTED');
  });
});

describe('grant expiry', () => {
  it('expires grants on the ledger once their validity ends', async () => {
    let now = new Date();
    const h = await startHarness({ clock: () => now });
    try {
      const ananya = await h.login('ananya');
      const grantId = (await ananya.get('/api/student/overview')).body.grants[0].id;
      await verifyEligibility(ananya, grantId);
      now = new Date(now.getTime() + 200 * 24 * 60 * 60 * 1000);
      assert.equal(await h.ctx.grants.expireDue(), 1);
      assert.equal((await h.ctx.ledger.query('GetGrant', grantId)).status, 'EXPIRED');
    } finally {
      await h.close();
    }
  });
});
