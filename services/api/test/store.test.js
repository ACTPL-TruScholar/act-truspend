import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { buildPolicy, defaultSpendingRules, policyHash } from '../src/consent/policy.js';
import { closeTestDatabase, openTestStore } from './helpers.js';

const institution = {
  id: 'INST-T',
  name: 'Test Institute',
  shortName: 'TI',
  issuerDid: 'did:web:ti.test',
  disbursementVpa: 'ti@demobank',
  sponsorName: 'Test Sponsor',
};

describe('MongoDB store', () => {
  let store;
  before(async () => {
    store = await openTestStore();
    await store.insert('institutions', institution);
  });
  after(closeTestDatabase);

  it('returns plain records without MongoDB internals', async () => {
    const record = await store.get('institutions', 'INST-T');
    assert.deepEqual(record, institution);
    assert.equal(await store.get('institutions', 'INST-NONE'), undefined);
  });

  it('rejects fields the model does not define and values it does not allow', async () => {
    await assert.rejects(
      store.insert('institutions', { ...institution, id: 'INST-X', issuerDid: 'did:web:x.test', extra: 1 }),
      /not in schema/,
    );
    await assert.rejects(store.insert('users', { id: 'USR-X', username: 'x', displayName: 'X', role: 'superuser' }), /role/);
    await assert.rejects(store.insert('institutions', institution), /duplicate key/);
  });

  it('matches usernames case-insensitively and keeps them unique', async () => {
    await store.insert('users', {
      id: 'USR-A',
      username: 'Admin.Test',
      displayName: 'Admin',
      role: 'institution_admin',
      institutionId: 'INST-T',
    });
    const found = await store.findOne('users', { username: 'admin.test' }, { collation: { locale: 'en', strength: 2 } });
    assert.equal(found?.id, 'USR-A');
    await assert.rejects(
      store.insert('users', { id: 'USR-B', username: 'ADMIN.TEST', displayName: 'Dup', role: 'auditor' }),
      /duplicate key/,
    );
  });

  it('stores a consent policy without changing its DRUNIX hash', async () => {
    const policy = buildPolicy({ ...defaultSpendingRules(), categoryLimitsPaise: {} }, institution);
    const hash = policyHash(policy);
    await store.insert('consentVersions', {
      id: 'GRANT-T-v1',
      grantId: 'GRANT-T',
      version: 1,
      policy,
      policyHash: hash,
      createdAt: '2026-10-07T00:00:00.000Z',
      createdBy: 'USR-A',
      ledgerTxId: 'tx-1',
    });
    const stored = await store.get('consentVersions', 'GRANT-T-v1');
    assert.equal(policyHash(stored.policy), hash);
    assert.deepEqual(stored.policy.categoryLimitsPaise, {});
  });

  it('keeps every concurrent update', async () => {
    await store.insert('statusLists', { id: 'LIST-T', institutionId: 'INST-T', purpose: 'revocation', bits: 'AA', usedIndices: [] });
    await Promise.all(
      Array.from({ length: 12 }, (_, i) => store.update('statusLists', 'LIST-T', (l) => ({ ...l, usedIndices: [...l.usedIndices, i] }))),
    );
    const list = await store.get('statusLists', 'LIST-T');
    assert.deepEqual(
      [...list.usedIndices].sort((a, b) => a - b),
      Array.from({ length: 12 }, (_, i) => i),
    );
  });
});
