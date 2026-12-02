import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { defaultSpendingRules } from '../src/consent/policy.js';
import { hashRecord } from '../src/lib/canonical.js';
import { signJwt } from '../src/lib/jws.js';
import { generateEd25519 } from '../src/lib/keys.js';
import { VerifierService } from '../src/vc/verifier.js';
import { closeTestDatabase, DEMO_PASSWORD, startHarness, verifyEligibility } from './helpers.js';

after(closeTestDatabase);

describe('student registration and BBS credentials', () => {
  let h, admin, studentClient, credentialId, student;
  const password = 'new-student-password-123';
  const nonce = 'bbs-test-nonce-123456';
  let request;
  const input = () => ({
    studentId: 'STU-BBS-1004', givenName: 'Asha', familyName: 'Sharma', email: 'asha@students.example',
    dateOfBirth: '2005-04-18', phone: '+91 9876543210', programme: 'B.Tech Computer Science',
    department: 'Computer Science', yearOfStudy: 2, enrolmentFrom: '2024-08-01',
    enrolmentUntil: `${new Date().getUTCFullYear() + 3}-07-31`, enrolmentStatus: 'ACTIVE',
    learningGrantEligible: true, scholarshipCategory: 'Merit', username: 'asha.sharma', password,
  });

  before(async () => {
    h = await startHarness();
    admin = await h.login('admin.dit');
  });
  after(async () => { if (h) await h.close(); });

  const presentation = async (claims = ['enrolmentStatus', 'learningGrantEligible'], binding = {}) =>
    h.ctx.wallet.present(student.id, credentialId, claims, { nonce, audience: h.ctx.verifierAudience, ...binding });
  const failed = (result) => result.checks.filter((check) => !check.passed).map((check) => check.id);

  it('registers identity, course dates and a personal login, then delivers a BBS signed VC', async () => {
    const response = await admin.post('/api/institution/students', input());
    assert.equal(response.status, 201, JSON.stringify(response.body));
    student = response.body.student;
    credentialId = response.body.credential.id;
    assert.equal(student.enrolmentFrom, input().enrolmentFrom);
    assert.equal(student.enrolmentUntil, input().enrolmentUntil);
    assert.equal(response.body.credential.format, 'bbs-2023');
    assert.deepEqual(response.body.login, { username: input().username });
    assert.ok(!JSON.stringify(response.body).includes(password));
    studentClient = await h.login('ASHA.SHARMA', password);
    const { body } = await studentClient.get('/api/student/overview');
    assert.equal(body.grants.length, 0);
    assert.equal(body.wallet.credentials.length, 1);
    const credential = body.wallet.credentials[0];
    assert.equal(credential.format, 'bbs-2023');
    assert.equal(credential.verifiableCredential.proof.cryptosuite, 'bbs-2023');
    assert.equal(credential.verifiableCredential.credentialSubject.email, input().email);
    assert.equal(credential.verifiableCredential.credentialSubject.enrolmentUntil, input().enrolmentUntil);
    assert.equal(credential.verifiableCredential.credentialSubject.scholarshipCategory, input().scholarshipCategory);
    assert.equal('cgpa' in credential.verifiableCredential.credentialSubject, false);
    assert.equal(credential.verifiableCredential.credentialSubject.phone, input().phone);
    assert.ok(!JSON.stringify(body).includes('secretKeyMultibase'));
    const account = await h.ctx.store.findOne('users', { studentId: student.id });
    assert.ok(account.passwordHash && !account.passwordHash.includes(password));
    await assert.rejects(() => h.login(input().username, DEMO_PASSWORD), /login failed/);
    const issuer = await h.ctx.issuer.identity(student.institutionId);
    request = { nonce, audience: h.ctx.verifierAudience, credentialType: 'StudentEligibilityCredential',
      trustedIssuerDids: [issuer.did], requiredClaims: { enrolmentStatus: 'ACTIVE', learningGrantEligible: true },
      optionalClaims: ['programme'], expectedSubjectDid: body.wallet.holderDid };
  });

  it('lists the course dates and credential on the institution roster', async () => {
    const { body } = await admin.get('/api/institution/students');
    const record = body.students.find((s) => s.id === student.id);
    assert.equal(record.department, input().department);
    assert.equal(record.enrolmentUntil, input().enrolmentUntil);
    assert.equal(record.credential.id, credentialId);
    assert.equal(record.credential.format, 'bbs-2023');
  });

  it('rejects duplicate IDs, emails and case-insensitive usernames without creating partial records', async () => {
    const candidates = [input(), { ...input(), studentId: 'STU-OTHER-1' },
      { ...input(), studentId: 'STU-OTHER-2', email: 'other@example.test', username: 'ASHA.SHARMA' }];
    for (const value of candidates) assert.equal((await admin.post('/api/institution/students', value)).status, 409);
    assert.equal(await h.ctx.store.get('students', 'STU-OTHER-1'), undefined);
    assert.equal(await h.ctx.store.get('students', 'STU-OTHER-2'), undefined);
  });

  it('rejects invalid dates, invalid identity details and attempts to choose another institution', async () => {
    for (const override of [
      { enrolmentUntil: '2020-01-01' }, { enrolmentFrom: '2035-01-01', enrolmentUntil: '2034-01-01' },
      { dateOfBirth: '2005-02-30' }, { email: 'invalid' }, { yearOfStudy: 11 }, { scholarshipCategory: '0' }, { password: 'short' },
      { institutionId: 'INST-OTHER' },
    ]) assert.equal((await admin.post('/api/institution/students', { ...input(), ...override })).status, 400);
  });

  it('restricts registration and revocation to the owning institution', async () => {
    const auditor = await h.login('auditor');
    assert.equal((await studentClient.post('/api/institution/students', input())).status, 403);
    assert.equal((await auditor.post('/api/institution/students', input())).status, 403);
    await h.ctx.store.insert('users', { id: 'USR-OTHER-ADMIN', username: 'other.admin', displayName: 'Other Admin', role: 'institution_admin', institutionId: 'INST-OTHER' });
    await h.ctx.store.insert('institutions', { id: 'INST-OTHER', name: 'Other Institution', shortName: 'OI', issuerDid: 'did:web:other.example', disbursementVpa: 'other@demobank', sponsorName: 'Other Sponsor' });
    const other = await h.login('other.admin');
    assert.equal((await other.post('/api/institution/credentials', { studentId: student.id })).status, 404);
    assert.equal((await other.post(`/api/institution/credentials/${credentialId}/revoke`, { reason: 'Not our student' })).status, 404);
  });

  it('derives randomised BBS proofs containing only selected claims', async () => {
    const first = await presentation();
    const second = await presentation();
    assert.notEqual(JSON.parse(first).verifiableCredential.proof.proofValue, JSON.parse(second).verifiableCredential.proof.proofValue);
    const subject = JSON.parse(first).verifiableCredential.credentialSubject;
    assert.deepEqual(Object.keys(subject).sort(), ['enrolmentStatus', 'id', 'learningGrantEligible']);
    for (const pii of ['Asha', 'Sharma', input().email, input().dateOfBirth, input().phone]) assert.ok(!first.includes(pii));
    const result = await h.ctx.verifier.verify(first, request);
    assert.equal(result.verified, true, JSON.stringify(result.checks));
    assert.deepEqual(result.disclosedClaims, request.requiredClaims);
  });

  it('verifies all signed identity and course fields, while retaining only requested claims', async () => {
    const all = (await h.ctx.wallet.list(student.id))[0].claims.map((c) => c.name);
    const result = await h.ctx.verifier.verify(await presentation(all), request);
    assert.equal(result.verified, true, JSON.stringify(result.checks));
    assert.ok(result.discardedClaims.includes('email'));
    assert.ok(result.discardedClaims.includes('enrolmentFrom'));
    assert.deepEqual(Object.keys(result.disclosedClaims).sort(), ['enrolmentStatus', 'learningGrantEligible', 'programme']);
    const missing = await h.ctx.verifier.verify(await presentation(['enrolmentStatus']), request);
    assert.deepEqual(failed(missing), ['requiredClaims']);
  });

  it('rejects altered claims, a changed status entry and an untrusted context', async () => {
    const original = JSON.parse(await presentation());
    for (const mutate of [
      (c) => { c.credentialSubject.learningGrantEligible = false; },
      (c) => { c.credentialStatus.statusListIndex = '0'; },
      (c) => { c['@context'].push('https://attacker.invalid/context'); },
    ]) {
      const envelope = structuredClone(original);
      mutate(envelope.verifiableCredential);
      assert.equal((await h.ctx.verifier.verify(JSON.stringify(envelope), request)).verified, false);
    }
  });

  it('rejects nonce/audience replay and a different student or holder key', async () => {
    const value = await presentation();
    for (const override of [{ nonce: 'different-nonce-123' }, { audience: 'https://other.example/verifier' }, { expectedSubjectDid: 'did:example:other-student' }]) {
      assert.equal((await h.ctx.verifier.verify(value, { ...request, ...override })).verified, false);
    }
    const envelope = JSON.parse(value);
    envelope.holderBinding = signJwt({ typ: 'truspend-vp+jwt' }, { nonce, aud: request.audience,
      iat: Math.floor(Date.now() / 1000), credentialHash: hashRecord(envelope.verifiableCredential) }, generateEd25519());
    assert.ok(failed(await h.ctx.verifier.verify(JSON.stringify(envelope), request)).includes('holderBinding'));
  });

  it('requires a derived proof and an authorised BBS public key', async () => {
    const original = JSON.parse(await presentation());
    const base = (await h.ctx.wallet.list(student.id))[0].verifiableCredential;
    assert.equal((await h.ctx.verifier.verify(JSON.stringify({ ...original, verifiableCredential: base }), request)).verified, false);
    const verifier = new VerifierService(h.ctx.ledger, (url) => h.ctx.issuer.resolveStatusList(url), () => new Date(), async (did) => {
      const document = await h.ctx.issuer.resolveDidDocument(did);
      document.verificationMethod[0].publicKeyMultibase = 'zUC7' + 'B'.repeat(130);
      return document;
    });
    assert.equal((await verifier.verify(JSON.stringify(original), request)).verified, false);
  });

  it('supports an older issuer registry through its signed BBS-key attestation', async () => {
    const olderRegistry = { query: async (fn, arg) => {
      const value = await h.ctx.ledger.query(fn, arg);
      const { bbsPublicKeyMultibase: _unused, ...legacy } = value;
      return legacy;
    } };
    const verifier = new VerifierService(olderRegistry, (url) => h.ctx.issuer.resolveStatusList(url), () => new Date(), (did) => h.ctx.issuer.resolveDidDocument(did));
    const result = await verifier.verify(await presentation(), request);
    assert.equal(result.verified, true, JSON.stringify(result.checks));
  });

  it('activates a new student grant using the BBS credential', async () => {
    const grant = await admin.post('/api/institution/grants', { studentId: student.id, programName: 'New Student Grant', amountPaise: 1_000_000, validityMonths: 6, rules: defaultSpendingRules() });
    assert.equal(grant.status, 201);
    const result = await verifyEligibility(studentClient, grant.body.grant.id);
    assert.equal(result.status, 200, JSON.stringify(result.body));
    assert.equal(result.body.grant.status, 'ACTIVE');
  });

  it('revokes the VC, shows the reason in the wallet and rejects its derived proof', async () => {
    const response = await admin.post(`/api/institution/credentials/${credentialId}/revoke`, { reason: 'Student left the course' });
    assert.equal(response.status, 200);
    const { body } = await studentClient.get('/api/student/overview');
    assert.equal(body.wallet.credentials[0].status, 'REVOKED');
    assert.equal(body.wallet.credentials[0].revocationReason, 'Student left the course');
    assert.deepEqual(failed(await h.ctx.verifier.verify(await presentation(), request)), ['status']);
    const payment = await studentClient.post(`/api/student/grants/${body.grants[0].id}/payments`, { merchantVpa: 'learnsphere@demoupi', amountPaise: 20_000, category: 'ONLINE_COURSE' });
    assert.equal(payment.body.transaction.decision.outcome, 'REJECTED');
    assert.ok(payment.body.transaction.decision.reasons.some((r) => r.code === 'CREDENTIAL_REVOKED'));
    assert.equal((await admin.post(`/api/institution/credentials/${credentialId}/revoke`, { reason: 'Repeated request' })).status, 200);
  });

  it('reissues BBS into the same wallet without removing the revoked credential', async () => {
    const response = await admin.post('/api/institution/credentials', { studentId: student.id });
    assert.equal(response.status, 201);
    const { body } = await studentClient.get('/api/student/overview');
    assert.equal(body.wallet.credentials.length, 2);
    assert.equal(body.wallet.credentials[0].credentialId, response.body.credential.id);
    assert.equal(body.wallet.credentials[0].format, 'bbs-2023');
    assert.equal(body.wallet.credentials[0].status, 'ACTIVE');
    assert.equal(body.wallet.credentials[1].status, 'REVOKED');
  });

  it('rolls back an incomplete registration when credential delivery fails', async () => {
    const receive = h.ctx.wallet.receive;
    h.ctx.wallet.receive = async () => { throw new Error('Delivery unavailable'); };
    try {
      const response = await admin.post('/api/institution/students', { ...input(), studentId: 'STU-ROLLBACK', email: 'rollback@example.test', username: 'rollback.user' });
      assert.equal(response.status, 500);
      assert.equal(await h.ctx.store.get('students', 'STU-ROLLBACK'), undefined);
      assert.equal(await h.ctx.store.findOne('users', { username: 'rollback.user' }), undefined);
      assert.equal(await h.ctx.store.findOne('wallets', { studentId: 'STU-ROLLBACK' }), undefined);
      assert.equal(await h.ctx.store.findOne('issuedCredentials', { studentId: 'STU-ROLLBACK' }), undefined);
    } finally { h.ctx.wallet.receive = receive; }
  });
});
