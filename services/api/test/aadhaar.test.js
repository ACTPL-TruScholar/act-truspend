import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { defaultSpendingRules } from '../src/consent/policy.js';
import { closeTestDatabase, startHarness, verifyAadhaar, verifyEligibility } from './helpers.js';

after(closeTestDatabase);

describe('Aadhaar offline verification (OVSE) before grant activation', () => {
  let h, admin, kabir;

  before(async () => {
    h = await startHarness();
    admin = await h.login('admin.dit');
    kabir = await h.login('kabir');
  });
  after(() => h.close());

  const newGrant = async () => {
    const created = await admin.post('/api/institution/grants', {
      studentId: 'STU-1002',
      programName: 'Aadhaar Test Grant',
      amountPaise: 5_000_00,
      validityMonths: 6,
      rules: defaultSpendingRules(),
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    return created.body.grant.id;
  };
  const failedIds = (identity) => identity.checks.filter((c) => !c.passed).map((c) => c.id);

  it('asks for Aadhaar verification in every eligibility request', async () => {
    const grantId = await newGrant();
    const request = await kabir.post(`/api/student/grants/${grantId}/eligibility/request`);
    assert.deepEqual(request.body.identity, { required: true, method: 'AADHAAR_OVSE', provider: 'SIMULATED', simulated: true, maxProofAgeHours: 72 });
    await kabir.post(`/api/student/grants/${grantId}/withdraw-consent`);
  });

  it('does not activate a grant without Aadhaar verification', async () => {
    const grantId = await newGrant();
    const res = await verifyEligibility(kabir, grantId, undefined, null);
    assert.equal(res.status, 422);
    assert.equal(res.body.error.code, 'ELIGIBILITY_NOT_VERIFIED');
    const failed = res.body.error.details.verification.checks.filter((c) => !c.passed).map((c) => c.id);
    assert.deepEqual(failed, ['aadhaarIdentity']);
    assert.equal((await h.ctx.ledger.query('GetGrant', grantId)).status, 'PENDING_ELIGIBILITY');
    await kabir.post(`/api/student/grants/${grantId}/withdraw-consent`);
  });

  for (const [scenario, check] of [['NAME_MISMATCH', 'nameMatch'], ['DOB_MISMATCH', 'dobMatch'], ['STALE', 'proofAge']]) {
    it(`fails the Aadhaar check and activation on ${scenario}`, async () => {
      const grantId = await newGrant();
      const request = await kabir.post(`/api/student/grants/${grantId}/eligibility/request`);
      const identity = await verifyAadhaar(kabir, grantId, request.body.challengeId, scenario);
      assert.equal(identity.status, 200);
      assert.equal(identity.body.identity.passed, false);
      assert.deepEqual(failedIds(identity.body.identity), [check]);
      const res = await verifyEligibility(kabir, grantId, undefined, scenario);
      assert.equal(res.body.error.code, 'ELIGIBILITY_NOT_VERIFIED');
      await kabir.post(`/api/student/grants/${grantId}/withdraw-consent`);
    });
  }

  it('rejects an altered proof and requires consent', async () => {
    const grantId = await newGrant();
    const { challengeId } = (await kabir.post(`/api/student/grants/${grantId}/eligibility/request`)).body;
    const { proof } = (await kabir.post('/api/student/aadhaar/sample-proof', { scenario: 'NAME_MISMATCH' })).body;
    const [header, , signature] = proof.split('.');
    const forgedPayload = Buffer.from(JSON.stringify({ simulated: true, referenceId: '0000', name: 'Kabir Mehta', dob: '01-01-2004', generatedAt: new Date().toISOString() })).toString('base64url');
    const forged = await kabir.post(`/api/student/grants/${grantId}/eligibility/identity`, { challengeId, aadhaarConsent: true, proof: `${header}.${forgedPayload}.${signature}` });
    assert.deepEqual(failedIds(forged.body.identity), ['uidaiSignature']);
    const noConsent = await kabir.post(`/api/student/grants/${grantId}/eligibility/identity`, { challengeId, aadhaarConsent: false, proof });
    assert.equal(noConsent.body.error.code, 'CONSENT_REQUIRED');
    await kabir.post(`/api/student/grants/${grantId}/withdraw-consent`);
  });

  it('activates with a matching proof and puts only a hash on DRUNIX', async () => {
    const grantId = await newGrant();
    const res = await verifyEligibility(kabir, grantId);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.ok(res.body.verification.checks.some((c) => c.id === 'aadhaarIdentity' && c.passed));
    assert.equal(res.body.grant.eligibility.identity.method, 'AADHAAR_OVSE');
    const onChain = await h.ctx.ledger.query('GetGrant', grantId);
    assert.equal(onChain.status, 'ACTIVE');
    assert.deepEqual(Object.keys(onChain.eligibility.identityCheck).sort(), ['method', 'provider', 'resultHash', 'verifiedAt']);
    assert.match(onChain.eligibility.identityCheck.resultHash, /^[a-f0-9]{64}$/);
    const chain = JSON.stringify(await h.ctx.ledger.listEvents());
    for (const pii of ['Kabir', 'Mehta', 'STU-1002']) assert.ok(!chain.includes(pii), `ledger contains ${pii}`);
  });
});
