'use strict';

const assert = require('node:assert/strict');
const { describe, it, beforeEach } = require('node:test');
const core = require('../lib/core');
const { FakeStub } = require('./fake-stub');

const H = (c) => c.repeat(64);
const ISSUER = 'did:web:issuer.test';
const JWK = { kty: 'OKP', crv: 'Ed25519', x: 'A'.repeat(43) };
// Shape of a BLS12-381 G2 Multikey (BBS+ issuer key).
const BBS = `zUC7${'B'.repeat(130)}`;
const OPERATOR = { role: 'operator', institutionId: null };
const MARCH = new Date('2026-03-01T00:00:00.000Z');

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

const decisionInput = (overrides = {}) => ({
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

/** Runs one write transaction; commits on success, discards writes on failure (as Fabric does). */
async function run(stub, fn, input, { caller = OPERATOR, at = MARCH } = {}) {
    stub.begin(at);
    try {
        const result = await core.invoke(fn, stub, caller, typeof input === 'string' ? input : JSON.stringify(input));
        stub.commit();
        return result;
    } catch (err) {
        stub.rollback();
        throw err;
    }
}

const q = (stub, fn, arg, caller = OPERATOR) => core.query(fn, stub, caller, arg);

async function rejects(promise, code) {
    await assert.rejects(promise, (err) => {
        assert.equal(err.code, code, `expected ${code}, got ${err.message}`);
        assert.ok(err.message.startsWith(`${code}: `));
        return true;
    });
}

async function activeGrant(stub) {
    await run(stub, 'RegisterIssuer', { did: ISSUER, name: 'Issuer', publicKeyJwk: JWK, bbsPublicKeyMultibase: BBS });
    await run(stub, 'CreateGrant', grantInput());
    await run(stub, 'ActivateGrant', { grantId: 'GRANT-TEST0001', presentationHash: H('e'), issuerDid: ISSUER, termsHash: H('f'), identityCheck: { method: 'AADHAAR_OVSE', provider: 'SIMULATED', resultHash: H('9'), verifiedAt: '2026-01-01T00:00:00.000Z' } });
}

describe('truspend chaincode core', () => {
    let stub;
    beforeEach(() => {
        stub = new FakeStub();
    });

    it('runs the grant lifecycle, tracks utilisation and emits events', async () => {
        await activeGrant(stub);
        const decided = await run(stub, 'RecordDecision', decisionInput());
        assert.equal(decided.decidedAt, MARCH.toISOString());
        const used = await run(stub, 'RecordUtilisation', { txnRef: 'TXN-0001', paymentRefHash: H('9') });
        assert.equal(used.grant.utilisedPaise, 200_000);
        assert.equal(used.decision.utilisation.balanceAfterPaise, 800_000);
        await rejects(run(stub, 'RecordUtilisation', { txnRef: 'TXN-0001', paymentRefHash: H('9') }), 'ALREADY_EXISTS');

        const grant = await q(stub, 'GetGrant', 'GRANT-TEST0001');
        assert.equal(grant.status, 'ACTIVE');
        assert.deepEqual(grant.eligibility, {
            presentationHash: H('e'),
            issuerDid: ISSUER,
            identityCheck: { method: 'AADHAAR_OVSE', provider: 'SIMULATED', resultHash: H('9'), verifiedAt: '2026-01-01T00:00:00.000Z' },
            verifiedAt: MARCH.toISOString(),
        });

        assert.deepEqual(stub.events.map((e) => e.name), ['IssuerRegistered', 'GrantCreated', 'GrantActivated', 'TransactionDecided', 'UtilisationRecorded']);
        const last = stub.events.at(-1).payload;
        assert.equal(last.eventType, 'UtilisationRecorded');
        assert.equal(last.timestamp, MARCH.toISOString());
        assert.deepEqual(Object.keys(last.data).sort(), ['decision', 'grant']);
    });

    it('requires an approved review before a flagged payment is utilised', async () => {
        await activeGrant(stub);
        await run(stub, 'RecordDecision', decisionInput({ decision: 'FLAGGED', riskScore: 75 }));
        await rejects(run(stub, 'RecordUtilisation', { txnRef: 'TXN-0001', paymentRefHash: H('9') }), 'INVALID_STATE');
        await run(stub, 'RecordReview', { txnRef: 'TXN-0001', outcome: 'APPROVED', reviewerRef: 'reviewer:abc', noteHash: H('7') });
        await run(stub, 'RecordUtilisation', { txnRef: 'TXN-0001', paymentRefHash: H('9') });
        await rejects(run(stub, 'RecordReview', { txnRef: 'TXN-0001', outcome: 'REJECTED', reviewerRef: 'reviewer:abc', noteHash: H('7') }), 'INVALID_STATE');

        await run(stub, 'RecordDecision', decisionInput({ txnRef: 'TXN-0002', decision: 'APPROVAL_REQUIRED', riskScore: null }));
        await run(stub, 'RecordReview', { txnRef: 'TXN-0002', outcome: 'REJECTED', reviewerRef: 'reviewer:abc', noteHash: H('7') });
        await rejects(run(stub, 'RecordUtilisation', { txnRef: 'TXN-0002', paymentRefHash: H('8') }), 'INVALID_STATE');
    });

    it('enforces balance and validity on approvals but still records rejected attempts', async () => {
        await activeGrant(stub);
        await rejects(run(stub, 'RecordDecision', decisionInput({ amountPaise: 1_000_001 })), 'INSUFFICIENT_BALANCE');
        await run(stub, 'RecordDecision', decisionInput({ amountPaise: 1_000_001, decision: 'REJECTED' }));
        await rejects(run(stub, 'RecordDecision', decisionInput({ txnRef: 'TXN-0002' }), { at: new Date('2027-02-01T00:00:00.000Z') }), 'GRANT_EXPIRED');
        await rejects(run(stub, 'RecordDecision', decisionInput({ txnRef: 'TXN-0003' }), { at: new Date('2025-12-01T00:00:00.000Z') }), 'GRANT_EXPIRED');
    });

    it('blocks activation after expiry and by untrusted or revoked issuers', async () => {
        await run(stub, 'CreateGrant', grantInput());
        const activate = (at) => run(stub, 'ActivateGrant', { grantId: 'GRANT-TEST0001', presentationHash: H('e'), issuerDid: ISSUER, termsHash: H('f'), identityCheck: { method: 'AADHAAR_OVSE', provider: 'SIMULATED', resultHash: H('9'), verifiedAt: '2026-01-01T00:00:00.000Z' } }, { at });
        await rejects(activate(), 'ISSUER_NOT_TRUSTED');
        await run(stub, 'RegisterIssuer', { did: ISSUER, name: 'Issuer', publicKeyJwk: JWK, bbsPublicKeyMultibase: BBS });
        await rejects(run(stub, 'RegisterIssuer', { did: ISSUER, name: 'Issuer', publicKeyJwk: JWK, bbsPublicKeyMultibase: BBS }), 'ALREADY_EXISTS');
        await rejects(activate(new Date('2027-02-01T00:00:00.000Z')), 'GRANT_EXPIRED');
        await run(stub, 'RevokeIssuer', { did: ISSUER, reason: 'Key compromise' });
        await rejects(activate(), 'ISSUER_NOT_TRUSTED');
        await run(stub, 'RegisterIssuer', { did: ISSUER, name: 'Issuer', publicKeyJwk: JWK, bbsPublicKeyMultibase: BBS });
        assert.equal((await activate()).status, 'ACTIVE');
    });

    it('applies attribute-based access control', async () => {
        await rejects(run(stub, 'CreateGrant', grantInput(), { caller: { role: 'auditor' } }), 'ACCESS_DENIED');
        await rejects(run(stub, 'CreateGrant', grantInput(), { caller: { role: null } }), 'ACCESS_DENIED');
        await rejects(run(stub, 'CreateGrant', grantInput(), { caller: { role: 'admin' } }), 'ACCESS_DENIED');
        const institutionB = { role: 'institution', institutionId: 'INST-B' };
        await rejects(run(stub, 'CreateGrant', grantInput(), { caller: institutionB }), 'ACCESS_DENIED');
        await run(stub, 'CreateGrant', grantInput({ institutionId: 'INST-B' }), { caller: institutionB });
        await rejects(run(stub, 'RecordDecision', decisionInput(), { caller: institutionB }), 'ACCESS_DENIED');
        await rejects(run(stub, 'UpdateGrantStatus', { grantId: 'GRANT-TEST0001', status: 'CLOSED', reason: 'x' }, { caller: { role: 'institution', institutionId: 'INST-C' } }), 'ACCESS_DENIED');
        await run(stub, 'UpdateGrantStatus', { grantId: 'GRANT-TEST0001', status: 'CLOSED', reason: 'Done' }, { caller: institutionB });
        await rejects(q(stub, 'GetGrant', 'GRANT-TEST0001', { role: null }), 'ACCESS_DENIED');
        assert.equal((await q(stub, 'GetGrant', 'GRANT-TEST0001', { role: 'auditor' })).status, 'CLOSED');
    });

    it('validates inputs strictly', async () => {
        const bad = [
            grantInput({ beneficiaryRef: 'not-a-hash' }),
            grantInput({ amountPaise: 10.5 }),
            grantInput({ amountPaise: 0 }),
            grantInput({ amountPaise: '100' }),
            grantInput({ currency: 'USD' }),
            grantInput({ grantId: 'G' }),
            grantInput({ validFrom: '2026-01-01T00:00:00Z' }),
            grantInput({ validFrom: '2026-02-30T00:00:00.000Z' }),
            grantInput({ validUntil: '2025-01-01T00:00:00.000Z' }),
            { ...grantInput(), studentName: 'x' },
        ];
        for (const input of bad) await rejects(run(stub, 'CreateGrant', input), 'INVALID_ARGUMENT');
        const { consentPolicyHash: _omit, ...missing } = grantInput();
        await rejects(run(stub, 'CreateGrant', missing), 'INVALID_ARGUMENT');
        await rejects(run(stub, 'CreateGrant', 'not json'), 'INVALID_ARGUMENT');
        // ActivateGrant needs the Aadhaar check as a method, provider and hash only: never Aadhaar data.
        const activation = { grantId: 'GRANT-TEST0001', presentationHash: H('e'), issuerDid: ISSUER, termsHash: H('f') };
        const identity = { method: 'AADHAAR_OVSE', provider: 'SIMULATED', resultHash: H('9'), verifiedAt: '2026-01-01T00:00:00.000Z' };
        for (const identityCheck of [undefined, null, { ...identity, method: 'OTP' }, { ...identity, provider: 'OTHER' }, { ...identity, resultHash: 'x' }, { ...identity, name: 'Asha' }, { ...identity, verifiedAt: 'yesterday' }]) {
            const input = identityCheck === undefined ? activation : { ...activation, identityCheck };
            await rejects(run(stub, 'ActivateGrant', input), 'INVALID_ARGUMENT');
        }
        await rejects(run(stub, 'CreateGrant', '[1]'), 'INVALID_ARGUMENT');
        await rejects(run(stub, 'RegisterIssuer', { did: 'did:web:x y', name: 'n', publicKeyJwk: JWK, bbsPublicKeyMultibase: null }), 'INVALID_ARGUMENT');
        await rejects(run(stub, 'RegisterIssuer', { did: ISSUER, name: 'n', publicKeyJwk: { ...JWK, d: 'secret' }, bbsPublicKeyMultibase: null }), 'INVALID_ARGUMENT');
        await rejects(run(stub, 'RegisterIssuer', { did: ISSUER, name: 'n', publicKeyJwk: JWK }), 'INVALID_ARGUMENT');
        await rejects(run(stub, 'RegisterIssuer', { did: ISSUER, name: 'n', publicKeyJwk: JWK, bbsPublicKeyMultibase: 'z6Mk-not-bbs' }), 'INVALID_ARGUMENT');
        await activeGrant(stub);
        const { riskScore: _r, ...noRisk } = decisionInput();
        await rejects(run(stub, 'RecordDecision', noRisk), 'INVALID_ARGUMENT');
        await rejects(run(stub, 'RecordDecision', decisionInput({ reasonCodes: ['lower'] })), 'INVALID_ARGUMENT');
        await rejects(run(stub, 'RecordDecision', decisionInput({ riskScore: 101 })), 'INVALID_ARGUMENT');
        await rejects(run(stub, 'NotAFunction', {}), 'INVALID_ARGUMENT');
        await rejects(q(stub, 'GetGrant', 'bad id!'), 'INVALID_ARGUMENT');
        await rejects(q(stub, 'GetIssuer', 'not-a-did'), 'INVALID_ARGUMENT');
    });

    it('versions consent and enforces the status transition table', async () => {
        await activeGrant(stub);
        await rejects(run(stub, 'UpdateConsentPolicy', { grantId: 'GRANT-TEST0001', consentVersion: 3, consentPolicyHash: H('1') }), 'INVALID_STATE');
        await run(stub, 'UpdateConsentPolicy', { grantId: 'GRANT-TEST0001', consentVersion: 2, consentPolicyHash: H('1') });
        await run(stub, 'UpdateGrantStatus', { grantId: 'GRANT-TEST0001', status: 'SUSPENDED', reason: 'Review' });
        await rejects(run(stub, 'RecordDecision', decisionInput()), 'INVALID_STATE');
        await rejects(run(stub, 'UpdateGrantStatus', { grantId: 'GRANT-TEST0001', status: 'ACTIVE', reason: 'Late' }, { at: new Date('2027-02-01T00:00:00.000Z') }), 'GRANT_EXPIRED');
        await run(stub, 'UpdateGrantStatus', { grantId: 'GRANT-TEST0001', status: 'ACTIVE', reason: 'Resumed' });
        await rejects(run(stub, 'UpdateGrantStatus', { grantId: 'GRANT-TEST0001', status: 'ACTIVE', reason: 'Again' }), 'INVALID_STATE');
        await rejects(run(stub, 'UpdateGrantStatus', { grantId: 'GRANT-TEST0001', status: 'EXPIRED', reason: 'Early' }), 'INVALID_STATE');
        await run(stub, 'UpdateGrantStatus', { grantId: 'GRANT-TEST0001', status: 'CLOSED', reason: 'Done' });
        await rejects(run(stub, 'UpdateGrantStatus', { grantId: 'GRANT-TEST0001', status: 'ACTIVE', reason: 'Reopen' }), 'INVALID_STATE');
        await rejects(run(stub, 'UpdateConsentPolicy', { grantId: 'GRANT-TEST0001', consentVersion: 3, consentPolicyHash: H('2') }), 'INVALID_STATE');

        const history = await q(stub, 'GetGrantHistory', 'GRANT-TEST0001');
        assert.equal(history.length, 6); // create, activate, policy v2, suspend, resume, close
        assert.equal(history[0].value.status, 'CLOSED');
        assert.equal(history[0].timestamp, MARCH.toISOString());
        assert.deepEqual(await q(stub, 'GetGrantHistory', 'GRANT-UNKNOWN'), []);
    });

    it('lists decisions by grant in txnRef order', async () => {
        await activeGrant(stub);
        await run(stub, 'CreateGrant', grantInput({ grantId: 'GRANT-TEST00012' }));
        assert.deepEqual(await q(stub, 'ListDecisionsByGrant', 'GRANT-TEST0001'), []);
        await run(stub, 'RecordDecision', decisionInput({ txnRef: 'TXN-0003', decision: 'REJECTED' }));
        await run(stub, 'RecordDecision', decisionInput({ txnRef: 'TXN-0001', decision: 'REJECTED' }));
        await run(stub, 'RecordDecision', decisionInput({ txnRef: 'TXN-0002', grantId: 'GRANT-TEST00012', decision: 'REJECTED' }));
        const listed = await q(stub, 'ListDecisionsByGrant', 'GRANT-TEST0001');
        assert.deepEqual(listed.map((d) => d.txnRef), ['TXN-0001', 'TXN-0003']);
        await rejects(run(stub, 'RecordDecision', decisionInput({ txnRef: 'TXN-0001', decision: 'REJECTED' })), 'ALREADY_EXISTS');
        await rejects(run(stub, 'RecordDecision', decisionInput({ txnRef: 'TXN-0009', grantId: 'GRANT-NOPE' })), 'NOT_FOUND');
    });

    it('writes deterministic, key-sorted JSON to world state', async () => {
        await activeGrant(stub);
        const raw = stub.state.get('GRANT~GRANT-TEST0001').toString('utf8');
        assert.equal(raw, core.stableStringify(JSON.parse(raw)));
        assert.ok(!raw.includes(' '));
    });
});
