import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { it } from 'node:test';
import { loadConfig } from '../src/config.js';
import { KeyStore } from '../src/lib/keystore.js';

it('persists the BBS key across restart and shares one key for concurrent issuance', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'truspend-bbs-key-'));
  try {
    const config = loadConfig({ NODE_ENV: 'test', DEMO_PASSWORD: 'test-password' }, { dataDir });
    const first = new KeyStore(config);
    const keys = await Promise.all(Array.from({ length: 5 }, () => first.issuerBbsKey('INST-TEST', 'did:web:issuer.test')));
    assert.ok(keys.every((key) => key === keys[0]));
    const publicKey = await keys[0].export({ publicKey: true });
    assert.equal(publicKey.secretKeyMultibase, undefined);
    const restarted = new KeyStore(config);
    const restored = await restarted.issuerBbsKey('INST-TEST', 'did:web:issuer.test');
    assert.deepEqual(await restored.export({ publicKey: true }), publicKey);
    assert.equal(fs.statSync(path.join(dataDir, 'keys.json')).mode & 0o777, 0o600);
  } finally {
    fs.rmSync(dataDir, { recursive: true });
  }
});
