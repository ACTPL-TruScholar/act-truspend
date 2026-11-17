import { Schema } from 'mongoose';
import { modelOptions, recordId, requiredString, revision, timestamp } from './common.js';

/** The registrar's log of eligibility credentials it issued, and their revocation state. */
export const issuedCredentialSchema = new Schema(
  {
    id: recordId,
    _rev: revision,
    institutionId: requiredString,
    studentId: requiredString,
    /** The credential's own `id` (urn:uuid:…), as carried inside the SD-JWT. */
    credentialUrn: { ...requiredString, unique: true },
    subjectDid: requiredString,
    format: { type: String, enum: ['bbs-2023', 'vc+sd-jwt'] },
    statusListUrl: requiredString,
    statusListIndex: { type: Number, required: true, min: 0 },
    issuedAt: timestamp(),
    validUntil: timestamp(),
    status: { type: String, required: true, enum: ['ACTIVE', 'REVOKED'] },
    revokedAt: timestamp(false),
    revocationReason: String,
  },
  { ...modelOptions, collection: 'issuedCredentials' },
);

issuedCredentialSchema.index({ institutionId: 1, issuedAt: -1 });
issuedCredentialSchema.index({ studentId: 1, issuedAt: -1 });
