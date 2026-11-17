import { Schema } from 'mongoose';
import { hexHash, modelOptions, recordId, requiredString, revision, timestamp } from './common.js';
import { consentPolicySchema } from './consent-policy.js';

/** Every version of a grant's consent policy, kept so earlier decisions can be audited. */
export const consentVersionSchema = new Schema(
  {
    id: recordId,
    _rev: revision,
    grantId: requiredString,
    version: { type: Number, required: true, min: 1 },
    policy: { type: consentPolicySchema, required: true },
    policyHash: hexHash,
    createdAt: timestamp(),
    createdBy: requiredString,
    ledgerTxId: requiredString,
  },
  { ...modelOptions, collection: 'consentVersions' },
);

consentVersionSchema.index({ grantId: 1, version: 1 }, { unique: true });
