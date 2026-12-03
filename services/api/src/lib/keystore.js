import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { generateEd25519 } from './keys.js';
import { logger } from './logger.js';
import * as BlsMultikey from '@digitalbazaar/bls12-381-multikey';

const secret = () => randomBytes(32).toString('base64url');

export class KeyStore {
  file;
  data;
  material;
  bbsKeys = new Map();

  constructor(config) {
    this.file = config.dataDir ? path.join(config.dataDir, 'keys.json') : null;
    this.data = this.load() ?? {
      version: 1,
      createdAt: new Date().toISOString(),
      operatorKey: generateEd25519(),
      issuerKeys: {},
      pseudonymKey: secret(),
      sessionSecret: secret(),
    };
    const supplied = config.secrets.demoPassword;
    if (!supplied && !this.data.demoPassword) {
      if (config.env === 'production') throw new Error('DEMO_PASSWORD must be set explicitly in production');
      this.data.demoPassword = randomBytes(9).toString('base64url');
    }
    this.persist();
    this.material = {
      operatorKey: this.data.operatorKey,
      issuerKeys: this.data.issuerKeys,
      pseudonymKey: config.secrets.pseudonymKey ?? this.data.pseudonymKey,
      sessionSecret: config.secrets.sessionSecret ?? this.data.sessionSecret,
      demoPassword: supplied ?? this.data.demoPassword,
      demoPasswordGenerated: !supplied,
    };
  }

  issuerKey(institutionId) {
    let key = this.data.issuerKeys[institutionId];
    if (!key) {
      key = generateEd25519();
      this.data.issuerKeys[institutionId] = key;
      this.persist();
      logger.info('Generated issuer signing key', { institutionId });
    }
    return key;
  }

  /** Signing key of the simulated UIDAI that issues sample Aadhaar offline proofs (see identity/aadhaar-ovse.js). */
  simulatedUidaiKey() {
    if (!this.data.simulatedUidaiKey) {
      this.data.simulatedUidaiKey = generateEd25519();
      this.persist();
    }
    return this.data.simulatedUidaiKey;
  }

  async issuerBbsKey(institutionId, controller) {
    // Cache the promise as well, so concurrent issuance never generates competing keys.
    if (!this.bbsKeys.has(institutionId)) {
      const pending = (async () => {
        this.data.bbsIssuerKeys ??= {};
        const saved = this.data.bbsIssuerKeys[institutionId];
        if (saved) return BlsMultikey.from(saved);
        const key = await BlsMultikey.generateBbsKeyPair({
          algorithm: BlsMultikey.ALGORITHMS.BBS_BLS12381_SHA256,
          controller,
          id: `${controller}#bbs-key-1`,
        });
        this.data.bbsIssuerKeys[institutionId] = await key.export({ publicKey: true, secretKey: true });
        this.persist();
        return key;
      })();
      this.bbsKeys.set(institutionId, pending);
      pending.catch(() => this.bbsKeys.delete(institutionId));
    }
    return this.bbsKeys.get(institutionId);
  }

  load() {
    if (!this.file || !fs.existsSync(this.file)) return null;
    const parsed = JSON.parse(fs.readFileSync(this.file, 'utf8'));
    if (parsed.version !== 1) throw new Error(`Unsupported key file version in ${this.file}`);
    return parsed;
  }

  persist() {
    if (!this.file) return;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, this.file);
  }
}
