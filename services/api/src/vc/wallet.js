import { badRequest, notFound } from '../lib/errors.js';
import { newId } from '../lib/ids.js';
import { decodeJwt } from '../lib/jws.js';
import { didJwk, generateEd25519, toPublicJwk } from '../lib/keys.js';
import { decodeDisclosure, presentSdJwt, splitSdJwt } from './sd-jwt.js';
import { deriveBbsCredential } from './bbs.js';
import { hashRecord } from '../lib/canonical.js';
import { signJwt } from '../lib/jws.js';

/**
 * Simulated student wallet (holder). It keeps the holder key and credentials server-side so the
 * prototype runs in any browser; a production wallet holds the key on the student's device and
 * TruSpend would only ever receive the presentation.
 */
export class WalletService {
  store;

  constructor(store) {
    this.store = store;
  }

  async ensureWallet(studentId) {
    const existing = await this.store.findOne('wallets', { studentId });
    if (existing) return existing;
    const holderKey = generateEd25519();
    try {
      return await this.store.insert('wallets', {
        id: newId('WAL'),
        studentId,
        holderDid: didJwk(holderKey),
        holderKey,
        credentials: [],
      });
    } catch (err) {
      // One wallet per student (unique index): another request created it first.
      if (err?.code === 11000) return this.store.findOne('wallets', { studentId });
      throw err;
    }
  }

  async holder(studentId) {
    const wallet = await this.ensureWallet(studentId);
    return { did: wallet.holderDid, publicKeyJwk: toPublicJwk(wallet.holderKey) };
  }

  async receive(studentId, credentialId, credential) {
    const wallet = await this.ensureWallet(studentId);
    await this.store.update('wallets', wallet.id, (w) => ({
      ...w,
      credentials: [
        ...w.credentials.filter((c) => c.credentialId !== credentialId),
        { credentialId, ...(typeof credential === 'string' ? { sdJwt: credential } : { verifiableCredential: credential }), receivedAt: new Date().toISOString() },
      ],
    }));
  }

  async list(studentId) {
    const wallet = await this.ensureWallet(studentId);
    return [...wallet.credentials].reverse().map((c) => {
      if (c.verifiableCredential) {
        const payload = c.verifiableCredential;
        return {
          credentialId: c.credentialId, format: 'bbs-2023', types: payload.type, issuer: payload.issuer,
          validFrom: payload.validFrom, validUntil: payload.validUntil, receivedAt: c.receivedAt,
          claims: Object.entries(payload.credentialSubject).filter(([name]) => name !== 'id').map(([name, value]) => ({ name, value })),
          verifiableCredential: payload,
        };
      }
      const { jwt, disclosures } = splitSdJwt(c.sdJwt);
      const payload = decodeJwt(jwt).payload;

      return {
        credentialId: c.credentialId,
        format: 'vc+sd-jwt',
        types: payload.type,
        issuer: payload.issuer,
        validFrom: payload.validFrom,
        validUntil: payload.validUntil,
        receivedAt: c.receivedAt,
        claims: disclosures.map((d) => {
          const { name, value } = decodeDisclosure(d);
          return { name, value };
        }),
      };
    });
  }

  /** Builds a presentation revealing only `disclose`, bound to the verifier's nonce and audience. */
  async present(studentId, credentialId, disclose, request) {
    const wallet = await this.ensureWallet(studentId);
    const credential = wallet.credentials.find((c) => c.credentialId === credentialId);
    if (!credential) throw notFound('Credential not found in wallet');
    const available = new Set((await this.list(studentId)).find((c) => c.credentialId === credentialId).claims.map((c) => c.name));
    const unknown = disclose.filter((name) => !available.has(name));
    if (unknown.length) throw badRequest(`Credential has no claim(s): ${unknown.join(', ')}`);
    if (credential.verifiableCredential) {
      const derived = await deriveBbsCredential(credential.verifiableCredential, [...new Set(disclose)], request);
      const holderBinding = signJwt({ typ: 'truspend-vp+jwt' }, {
        nonce: request.nonce, aud: request.audience, iat: Math.floor(Date.now() / 1000),
        credentialHash: hashRecord(derived),
      }, wallet.holderKey);
      return JSON.stringify({ format: 'bbs-2023', verifiableCredential: derived, holderBinding });
    }
    return presentSdJwt(credential.sdJwt, disclose, wallet.holderKey, {
      nonce: request.nonce,
      audience: request.audience,
      issuedAt: Math.floor(Date.now() / 1000),
    });
  }
}
