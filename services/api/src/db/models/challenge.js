import { Schema } from 'mongoose';
import { modelOptions, recordId, requiredString, revision, timestamp } from './common.js';
import { identityCheckSchema } from './grant.js';

/** Single-use, five-minute eligibility challenge: the verifier's nonce and audience for one presentation. */
export const challengeSchema = new Schema(
  {
    id: recordId,
    _rev: revision,
    grantId: requiredString,
    studentId: requiredString,
    nonce: requiredString,
    audience: requiredString,
    createdAt: timestamp(),
    expiresAt: timestamp(),
    /** Set when the challenge is consumed; a used challenge is never accepted again. */
    usedAt: timestamp(false),
    /** Latest Aadhaar offline verification for this challenge; activation requires it to have passed. */
    identityCheck: { type: identityCheckSchema, default: undefined },
  },
  { ...modelOptions, collection: 'challenges' },
);

challengeSchema.index({ grantId: 1 });
