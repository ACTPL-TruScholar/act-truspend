import { Schema } from 'mongoose';
import { embeddedOptions, modelOptions, recordId, requiredString, revision, timestamp } from './common.js';

/** Ed25519 private key (JWK) of the holder. */
const holderKeySchema = new Schema(
  {
    kty: { type: String, required: true, enum: ['OKP'] },
    crv: { type: String, required: true, enum: ['Ed25519'] },
    x: requiredString,
    d: requiredString,
  },
  embeddedOptions,
);

const walletCredentialSchema = new Schema(
  {
    credentialId: requiredString,
    /** The SD-JWT VC with all its disclosures, as issued. */
    sdJwt: { type: String },
    verifiableCredential: Schema.Types.Mixed,
    receivedAt: timestamp(),
  },
  embeddedOptions,
);

/**
 * Simulated student wallet. A production wallet keeps the holder key on the student's device;
 * it is stored server-side here only so the prototype runs in any browser.
 */
export const walletSchema = new Schema(
  {
    id: recordId,
    _rev: revision,
    studentId: { ...requiredString, unique: true },
    holderDid: requiredString,
    holderKey: { type: holderKeySchema, required: true },
    credentials: { type: [walletCredentialSchema], required: true },
  },
  { ...modelOptions, collection: 'wallets' },
);
