'use strict';

const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const { contracts, TruSpendContract } = require('..');
const { FakeStub } = require('./fake-stub');

const identity = (attrs) => ({ getAttributeValue: (name) => (name in attrs ? attrs[name] : null) });
const H = (c) => c.repeat(64);

describe('TruSpendContract (fabric-contract-api wrapper)', () => {
    it('is exported as the default contract', () => {
        assert.deepEqual(contracts, [TruSpendContract]);
        assert.equal(new TruSpendContract().getName(), 'truspend');
    });

    it('reads the role from certificate attributes and returns raw JSON strings', async () => {
        const contract = new TruSpendContract();
        const stub = new FakeStub();
        const operator = { stub, clientIdentity: identity({ 'truspend.role': 'operator' }) };
        const auditor = { stub, clientIdentity: identity({ 'truspend.role': 'auditor' }) };
        const at = new Date('2026-03-01T00:00:00.000Z');

        stub.begin(at);
        const json = await contract.RegisterIssuer(operator, JSON.stringify({ did: 'did:web:issuer.test', name: 'Issuer', publicKeyJwk: { kty: 'OKP', crv: 'Ed25519', x: 'A'.repeat(43) }, bbsPublicKeyMultibase: null }));
        stub.commit();
        assert.equal(typeof json, 'string');
        assert.equal(JSON.parse(json).status, 'ACTIVE');

        stub.begin(at);
        await assert.rejects(
            contract.CreateGrant(
                auditor,
                JSON.stringify({
                    grantId: 'GRANT-TEST0001',
                    programRef: 'PRG-TEST',
                    institutionId: 'INST-A',
                    beneficiaryRef: H('b'),
                    amountPaise: 100000,
                    currency: 'INR',
                    validFrom: '2026-01-01T00:00:00.000Z',
                    validUntil: '2027-01-01T00:00:00.000Z',
                    consentPolicyHash: H('c'),
                }),
            ),
            /ACCESS_DENIED: role auditor may not call CreateGrant/,
        );
        stub.rollback();

        stub.begin(at);
        assert.equal(JSON.parse(await contract.GetIssuer(auditor, 'did:web:issuer.test')).did, 'did:web:issuer.test');
        await assert.rejects(contract.GetGrant(auditor, 'GRANT-NONE'), /NOT_FOUND: grant GRANT-NONE not found/);
        stub.rollback();
    });
});
