import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { generateEd25519, toPublicJwk } from '../src/lib/keys.js';
import { LocalDrunixLedger } from '../src/ledger/local-drunix.js';
import { LedgerError } from '../src/ledger/types.js';

const H = (c) => c.repeat(64);
const ISSUER = 'did:web:issuer.test';

function ledger(options = {}) {
  return LocalDrunixLedger.open({
    filePath: options.filePath ?? null,
    endorserKey: KEY,
    identity: { mspId: 'TestMSP', role: options.role ?? 'operator', institutionId: options.institutionId },
    clock: options.now,
  });
}
const KEY = generateEd25519();

const grantInput = (overrides = {}) => ({
  grantId: 'GRANT-TEST0001',
  programRef: 'PRG-TEST',
  institutionId: 'INST-A',
  beneficiaryRef: H('b'),
  amountPaise: 1_000_000,
  currency: 'INR',
  validFrom: '2026-01-01T00:00:00.000Z',
  validUntil: '2027-01-01T00:00:00.000Z',
  consentPolicyHash: H('c'),
  ...overrides,
});

const decision = (overrides = {}) => ({
  txnRef: 'TXN-0001',
  grantId: 'GRANT-TEST0001',
  amountPaise: 200_000,
  category: 'ONLINE_COURSE',
  merchantId: 'MER-ONE',
  decision: 'APPROVED',
  riskScore: 10,
  reasonCodes: ['CATEGORY_PERMITTED'],
  decisionHash: H('d'),
  ...overrides,
});

async function activeGrant(l) {
  await l.submit('RegisterIssuer', { did: ISSUER, name: 'Issuer', publicKeyJwk: toPublicJwk(generateEd25519()), bbsPublicKeyMultibase: null });
  await l.submit('CreateGrant', grantInput());
  await l.submit('ActivateGrant', { grantId: 'GRANT-TEST0001', presentationHash: H('e'), issuerDid: ISSUER, termsHash: H('f'), identityCheck: { method: 'AADHAAR_OVSE', provider: 'SIMULATED', resultHash: H('9'), verifiedAt: '2026-01-01T00:00:00.000Z' } });
}

async function rejects(promise, code) {
  await assert.rejects(promise, (err) => err instanceof LedgerError && err.code === code);
}

const at = (iso) => () => new Date(iso);

describe('truspend contract (local DRUNIX)', () => {
  it('runs the grant lifecycle and tracks utilisation', async () => {
    const l = await ledger({ now: at('2026-03-01T00:00:00.000Z') });
    await activeGrant(l);
    const recorded = await l.submit('RecordDecision', decision());
    assert.equal(recorded.eventType, 'TransactionDecided');
    const used = await l.submit('RecordUtilisation', { txnRef: 'TXN-0001', paymentRefHash: H('9') });
    assert.equal(used.result.grant.utilisedPaise, 200_000);
    assert.equal(used.result.decision.utilisation?.balanceAfterPaise, 800_000);
    await rejects(l.submit('RecordUtilisation', { txnRef: 'TXN-0001', paymentRefHash: H('9') }), 'ALREADY_EXISTS');
    const grant = await l.query('GetGrant', 'GRANT-TEST0001');
    assert.equal(grant.status, 'ACTIVE');
    assert.equal(grant.eligibility?.issuerDid, ISSUER);
  });

  it('requires review approval before a flagged payment can be utilised', async () => {
    const l = await ledger({ now: at('2026-03-01T00:00:00.000Z') });
    await activeGrant(l);
    await l.submit('RecordDecision', decision({ decision: 'FLAGGED', riskScore: 75 }));
    await rejects(l.submit('RecordUtilisation', { txnRef: 'TXN-0001', paymentRefHash: H('9') }), 'INVALID_STATE');
    await l.submit('RecordReview', { txnRef: 'TXN-0001', outcome: 'APPROVED', reviewerRef: 'reviewer:abc', noteHash: H('7') });
    await l.submit('RecordUtilisation', { txnRef: 'TXN-0001', paymentRefHash: H('9') });
    await rejects(
      l.submit('RecordReview', { txnRef: 'TXN-0001', outcome: 'REJECTED', reviewerRef: 'reviewer:abc', noteHash: H('7') }),
      'INVALID_STATE',
    );

    await l.submit('RecordDecision', decision({ txnRef: 'TXN-0002', decision: 'APPROVAL_REQUIRED' }));
    await l.submit('RecordReview', { txnRef: 'TXN-0002', outcome: 'REJECTED', reviewerRef: 'reviewer:abc', noteHash: H('7') });
    await rejects(l.submit('RecordUtilisation', { txnRef: 'TXN-0002', paymentRefHash: H('8') }), 'INVALID_STATE');
  });

  it('enforces balance and validity on approvals', async () => {
    const l = await ledger({ now: at('2026-03-01T00:00:00.000Z') });
    await activeGrant(l);
    await rejects(l.submit('RecordDecision', decision({ amountPaise: 1_000_001 })), 'INSUFFICIENT_BALANCE');
    // Rejected attempts are still recorded so they remain auditable.
    await l.submit('RecordDecision', decision({ amountPaise: 1_000_001, decision: 'REJECTED' }));

    const late = await ledger({ now: at('2027-02-01T00:00:00.000Z') });
    await activeGrantExpired(late);
  });

  async function activeGrantExpired(l) {
    await l.submit('RegisterIssuer', { did: ISSUER, name: 'Issuer', publicKeyJwk: toPublicJwk(generateEd25519()), bbsPublicKeyMultibase: null });
    await l.submit('CreateGrant', grantInput());
    await rejects(
      l.submit('ActivateGrant', { grantId: 'GRANT-TEST0001', presentationHash: H('e'), issuerDid: ISSUER, termsHash: H('f'), identityCheck: { method: 'AADHAAR_OVSE', provider: 'SIMULATED', resultHash: H('9'), verifiedAt: '2026-01-01T00:00:00.000Z' } }),
      'GRANT_EXPIRED',
    );
    await l.submit('UpdateGrantStatus', { grantId: 'GRANT-TEST0001', status: 'EXPIRED', reason: 'Validity ended' });
  }

  it('blocks activation by an untrusted or revoked issuer', async () => {
    const l = await ledger({ now: at('2026-03-01T00:00:00.000Z') });
    await l.submit('CreateGrant', grantInput());
    const activate = () =>
      l.submit('ActivateGrant', { grantId: 'GRANT-TEST0001', presentationHash: H('e'), issuerDid: ISSUER, termsHash: H('f'), identityCheck: { method: 'AADHAAR_OVSE', provider: 'SIMULATED', resultHash: H('9'), verifiedAt: '2026-01-01T00:00:00.000Z' } });
    await rejects(activate(), 'ISSUER_NOT_TRUSTED');
    await l.submit('RegisterIssuer', { did: ISSUER, name: 'Issuer', publicKeyJwk: toPublicJwk(generateEd25519()), bbsPublicKeyMultibase: null });
    await l.submit('RevokeIssuer', { did: ISSUER, reason: 'Compromised' });
    await rejects(activate(), 'ISSUER_NOT_TRUSTED');
  });

  it('applies role-based access control', async () => {
    await rejects((await ledger({ role: 'auditor' })).submit('CreateGrant', grantInput()), 'ACCESS_DENIED');
    await rejects((await ledger({ role: 'intruder' })).submit('CreateGrant', grantInput()), 'ACCESS_DENIED');
    const institution = await ledger({ role: 'institution', institutionId: 'INST-B' });
    await rejects(institution.submit('CreateGrant', grantInput()), 'ACCESS_DENIED');
    await institution.submit('CreateGrant', grantInput({ institutionId: 'INST-B' }));
    await rejects(institution.submit('RecordDecision', decision()), 'ACCESS_DENIED');
  });

  it('validates inputs strictly', async () => {
    const l = await ledger();
    await rejects(l.submit('CreateGrant', grantInput({ beneficiaryRef: 'not-a-hash' })), 'INVALID_ARGUMENT');
    await rejects(l.submit('CreateGrant', grantInput({ amountPaise: 10.5 })), 'INVALID_ARGUMENT');
    await rejects(l.submit('CreateGrant', grantInput({ currency: 'USD' })), 'INVALID_ARGUMENT');
    await rejects(l.submit('CreateGrant', { ...grantInput(), studentName: 'x' }), 'INVALID_ARGUMENT');
    await rejects(l.submit('CreateGrant', grantInput({ validUntil: '2025-01-01T00:00:00.000Z' })), 'INVALID_ARGUMENT');
  });

  it('versions consent policies and enforces the status transition table', async () => {
    const l = await ledger({ now: at('2026-03-01T00:00:00.000Z') });
    await activeGrant(l);
    await rejects(
      l.submit('UpdateConsentPolicy', { grantId: 'GRANT-TEST0001', consentVersion: 3, consentPolicyHash: H('1') }),
      'INVALID_STATE',
    );
    await l.submit('UpdateConsentPolicy', { grantId: 'GRANT-TEST0001', consentVersion: 2, consentPolicyHash: H('1') });
    await l.submit('UpdateGrantStatus', { grantId: 'GRANT-TEST0001', status: 'SUSPENDED', reason: 'Review' });
    await rejects(l.submit('RecordDecision', decision()), 'INVALID_STATE');
    await l.submit('UpdateGrantStatus', { grantId: 'GRANT-TEST0001', status: 'ACTIVE', reason: 'Resumed' });
    await rejects(l.submit('UpdateGrantStatus', { grantId: 'GRANT-TEST0001', status: 'EXPIRED', reason: 'Too early' }), 'INVALID_STATE');
    await l.submit('UpdateGrantStatus', { grantId: 'GRANT-TEST0001', status: 'CLOSED', reason: 'Done' });
    await rejects(l.submit('UpdateGrantStatus', { grantId: 'GRANT-TEST0001', status: 'ACTIVE', reason: 'Reopen' }), 'INVALID_STATE');
    const history = await l.query('GetGrantHistory', 'GRANT-TEST0001');
    assert.equal(history.length, 6); // create, activate, policy v2, suspend, resume, close
    assert.equal(history[0].value.status, 'CLOSED');
  });

  it('lists decisions by grant in txnRef order', async () => {
    const l = await ledger({ now: at('2026-03-01T00:00:00.000Z') });
    await activeGrant(l);
    assert.deepEqual(await l.query('ListDecisionsByGrant', 'GRANT-TEST0001'), []);
    await l.submit('RecordDecision', decision({ txnRef: 'TXN-0003', decision: 'REJECTED' }));
    await l.submit('RecordDecision', decision({ txnRef: 'TXN-0001', decision: 'REJECTED' }));
    const listed = await l.query('ListDecisionsByGrant', 'GRANT-TEST0001');
    assert.deepEqual(
      listed.map((d) => d.txnRef),
      ['TXN-0001', 'TXN-0003'],
    );
  });

  it('replays activations from before the Aadhaar check was required', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'truspend-ledger-'));
    const file = path.join(dir, 'ledger.jsonl');
    try {
      const l = await ledger({ filePath: file, now: at('2026-03-01T00:00:00.000Z') });
      await activeGrant(l);
      await l.submit('RecordDecision', decision());
      // Rewrite the activation block as an older API wrote it: no identityCheck argument.
      const lines = fs.readFileSync(file, 'utf8').trim().split('\n');
      const index = lines.findIndex((line) => JSON.parse(line).tx.fn === 'ActivateGrant');
      const block = JSON.parse(lines[index]);
      delete block.tx.args.identityCheck;
      lines[index] = JSON.stringify(block);
      fs.writeFileSync(file, `${lines.join('\n')}\n`);

      const reopened = await ledger({ filePath: file, now: at('2026-03-01T00:00:00.000Z') });
      const grant = await reopened.query('GetGrant', 'GRANT-TEST0001');
      assert.equal(grant.status, 'ACTIVE');
      assert.equal(grant.utilisedPaise, 0);
      assert.equal('identityCheck' in grant.eligibility, false);
      assert.equal((await reopened.query('GetDecision', 'TXN-0001')).decision, 'APPROVED');
      // A new activation still has to carry the Aadhaar check.
      await reopened.submit('CreateGrant', grantInput({ grantId: 'GRANT-TEST0002' }));
      await rejects(reopened.submit('ActivateGrant', { grantId: 'GRANT-TEST0002', presentationHash: H('e'), issuerDid: ISSUER, termsHash: H('f') }), 'INVALID_ARGUMENT');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('detects tampering with the block file and rebuilds state on restart', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'truspend-ledger-'));
    const file = path.join(dir, 'ledger.jsonl');
    try {
      const l = await ledger({ filePath: file, now: at('2026-03-01T00:00:00.000Z') });
      await activeGrant(l);
      await l.submit('RecordDecision', decision());
      await l.submit('RecordUtilisation', { txnRef: 'TXN-0001', paymentRefHash: H('9') });
      assert.equal((await l.verifyIntegrity()).verified, true);

      const reopened = await ledger({ filePath: file, now: at('2026-03-01T00:00:00.000Z') });
      assert.equal((await reopened.query('GetGrant', 'GRANT-TEST0001')).utilisedPaise, 200_000);

      // Inflate the grant amount in block 1 and recompute that block's own hashes: the chain still breaks.
      const lines = fs.readFileSync(file, 'utf8').trim().split('\n');
      const block = JSON.parse(lines[1]);
      block.tx.args.amountPaise = 5_000_000;
      lines[1] = JSON.stringify(block);
      fs.writeFileSync(file, `${lines.join('\n')}\n`);
      const report = await l.verifyIntegrity();
      assert.equal(report.verified, false);
      assert.equal(report.brokenAt?.blockNumber, 1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
