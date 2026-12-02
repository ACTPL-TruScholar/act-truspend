import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { loadConfig } from '../src/config.js';
import { KeyStore } from '../src/lib/keystore.js';
import { didJwk, generateEd25519, toPublicJwk } from '../src/lib/keys.js';
import { LocalDrunixLedger } from '../src/ledger/local-drunix.js';
import { IssuerService } from '../src/vc/issuer.js';
import { decodeDisclosure, presentSdJwt, splitSdJwt } from '../src/vc/sd-jwt.js';
import { decodeList, emptyBitstring, encodeList, getBit, setBit } from '../src/vc/status-list.js';
import { VerifierService } from '../src/vc/verifier.js';
import { WalletService } from '../src/vc/wallet.js';
import { closeTestDatabase, openTestStore } from './helpers.js';

const BASE = 'http://localhost:5173';
const AUDIENCE = `${BASE}/api/verifier`;
const NONCE = 'test-nonce-0123456789';

async function setup() {
  const config = loadConfig({ NODE_ENV: 'test', DEMO_PASSWORD: 'x-password' }, { dataDir: null });
  const store = await openTestStore();
  const keys = new KeyStore(config);
  await store.insert('institutions', {
    id: 'INST-TEST',
    name: 'Test Institute',
    shortName: 'TI',
    issuerDid: 'did:web:ti.test',
    disbursementVpa: 'ti@demobank',
    sponsorName: 'Test Sponsor',
  });
  await store.insert('students', {
    id: 'STU-1',
    institutionId: 'INST-TEST',
    givenName: 'Test',
    familyName: 'Student',
    email: 'student@test.example',
    dateOfBirth: '2005-01-01',
    programme: 'B.Tech',
    yearOfStudy: 2,
    enrolmentStatus: 'ACTIVE',
    learningGrantEligible: true,
    scholarshipCategory: 'General',
  });
  const ledger = await LocalDrunixLedger.open({
    filePath: null,
    endorserKey: keys.material.operatorKey,
    identity: { mspId: 'TruSpendMSP', role: 'operator' },
  });
  const issuer = new IssuerService(store, keys, BASE);
  const id = await issuer.identity('INST-TEST');
  await ledger.submit('RegisterIssuer', { did: id.did, name: id.name, publicKeyJwk: id.publicKeyJwk, bbsPublicKeyMultibase: id.bbsPublicKeyMultibase });
  const wallet = new WalletService(store);
  const verifier = new VerifierService(ledger, (url) => issuer.resolveStatusList(url));
  const { record, sdJwt } = await issuer.issueEligibilityCredential('STU-1', await wallet.holder('STU-1'), { format: 'vc+sd-jwt' });
  await wallet.receive('STU-1', record.id, sdJwt);
  const request = {
    nonce: NONCE,
    audience: AUDIENCE,
    credentialType: 'StudentEligibilityCredential',
    trustedIssuerDids: [id.did],
    requiredClaims: { enrolmentStatus: 'ACTIVE', learningGrantEligible: true },
    optionalClaims: ['programme'],
    expectedSubjectDid: (await wallet.holder('STU-1')).did,
  };
  return { store, ledger, issuer, wallet, verifier, record, sdJwt, request };
}

after(closeTestDatabase);

const failed = (result) => result.checks.filter((c) => !c.passed).map((c) => c.id);

describe('status list', () => {
  it('round-trips bits through the GZIP/multibase encoding', () => {
    const bits = emptyBitstring();
    setBit(bits, 0, true);
    setBit(bits, 131_071, true);
    const decoded = decodeList(encodeList(bits));
    assert.equal(getBit(decoded, 0), true);
    assert.equal(getBit(decoded, 1), false);
    assert.equal(getBit(decoded, 131_071), true);
  });
});

describe('SD-JWT verifiable credentials', () => {
  it('verifies a minimum-disclosure presentation and keeps only requested claims', async () => {
    const { wallet, verifier, record, request } = await setup();
    const presentation = await wallet.present('STU-1', record.id, ['enrolmentStatus', 'learningGrantEligible'], {
      nonce: NONCE,
      audience: AUDIENCE,
    });
    const result = await verifier.verify(presentation, request);
    assert.deepEqual(failed(result), []);
    assert.equal(result.verified, true);
    assert.deepEqual(result.disclosedClaims, { enrolmentStatus: 'ACTIVE', learningGrantEligible: true });
    // Name, date of birth, scholarship category etc. never left the wallet.
    assert.equal(splitSdJwt(presentation).disclosures.length, 2);
  });

  it('discards claims the verifier did not ask for', async () => {
    const { wallet, verifier, record, request } = await setup();
    const presentation = await wallet.present('STU-1', record.id, ['enrolmentStatus', 'learningGrantEligible', 'scholarshipCategory', 'dateOfBirth'], {
      nonce: NONCE,
      audience: AUDIENCE,
    });
    const result = await verifier.verify(presentation, request);
    assert.equal(result.verified, true);
    assert.deepEqual(Object.keys(result.disclosedClaims).sort(), ['enrolmentStatus', 'learningGrantEligible']);
    assert.deepEqual(result.discardedClaims.sort(), ['dateOfBirth', 'scholarshipCategory']);
  });

  it('fails when a required claim is withheld', async () => {
    const { wallet, verifier, record, request } = await setup();
    const presentation = await wallet.present('STU-1', record.id, ['enrolmentStatus'], { nonce: NONCE, audience: AUDIENCE });
    const result = await verifier.verify(presentation, request);
    assert.deepEqual(failed(result), ['requiredClaims']);
  });

  it('rejects a replayed presentation (wrong nonce) and a different audience', async () => {
    const { wallet, verifier, record, request } = await setup();
    const presentation = await wallet.present('STU-1', record.id, ['enrolmentStatus', 'learningGrantEligible'], {
      nonce: 'another-nonce-123456',
      audience: AUDIENCE,
    });
    assert.deepEqual(failed(await verifier.verify(presentation, request)), ['holderBinding']);
    const elsewhere = await wallet.present('STU-1', record.id, ['enrolmentStatus', 'learningGrantEligible'], {
      nonce: NONCE,
      audience: 'https://other.example/verifier',
    });
    assert.deepEqual(failed(await verifier.verify(elsewhere, request)), ['holderBinding']);
  });

  it('detects a forged disclosure value', async () => {
    const { wallet, verifier, record, request } = await setup();
    const presentation = await wallet.present('STU-1', record.id, ['enrolmentStatus', 'learningGrantEligible'], {
      nonce: NONCE,
      audience: AUDIENCE,
    });
    const parts = presentation.split('~');
    const index = parts.findIndex((p, i) => i > 0 && i < parts.length - 1 && decodeDisclosure(p).name === 'learningGrantEligible');
    const original = decodeDisclosure(parts[index]);
    parts[index] = Buffer.from(JSON.stringify([original.salt, 'learningGrantEligible', false])).toString('base64url');
    const result = await verifier.verify(parts.join('~'), request);
    assert.ok(failed(result).includes('disclosures'));
    assert.ok(failed(result).includes('holderBinding'));
  });

  it('rejects a credential presented by someone else', async () => {
    const { verifier, sdJwt, request } = await setup();
    const thief = generateEd25519();
    const presentation = presentSdJwt(sdJwt, ['enrolmentStatus', 'learningGrantEligible'], thief, {
      nonce: NONCE,
      audience: AUDIENCE,
      issuedAt: Math.floor(Date.now() / 1000),
    });
    const result = await verifier.verify(presentation, { ...request });
    assert.ok(failed(result).includes('holderBinding'));
    const asThief = await verifier.verify(presentation, { ...request, expectedSubjectDid: didJwk(toPublicJwk(thief)) });
    assert.ok(failed(asThief).includes('subject'));
  });

  it('fails after the issuer revokes the credential', async () => {
    const { wallet, verifier, issuer, record, request } = await setup();
    await issuer.revoke(record.id, 'Student withdrew from programme');
    const presentation = await wallet.present('STU-1', record.id, ['enrolmentStatus', 'learningGrantEligible'], {
      nonce: NONCE,
      audience: AUDIENCE,
    });
    assert.deepEqual(failed(await verifier.verify(presentation, request)), ['status']);
  });

  it('rejects credentials from issuers that are not trusted for the grant or are revoked on DRUNIX', async () => {
    const { wallet, verifier, ledger, record, request } = await setup();
    const presentation = await wallet.present('STU-1', record.id, ['enrolmentStatus', 'learningGrantEligible'], {
      nonce: NONCE,
      audience: AUDIENCE,
    });
    assert.deepEqual(failed(await verifier.verify(presentation, { ...request, trustedIssuerDids: ['did:web:other.test'] })), ['issuer']);
    await ledger.submit('RevokeIssuer', { did: 'did:web:ti.test', reason: 'Key compromise drill' });
    assert.deepEqual(failed(await verifier.verify(presentation, request)), ['issuer']);
  });
});
