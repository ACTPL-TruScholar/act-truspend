import { Schema } from 'mongoose';
import { modelOptions, recordId, requiredString, revision } from './common.js';

/** An issuer's W3C Bitstring Status List for revocation. */
export const statusListSchema = new Schema(
  {
    id: recordId,
    _rev: revision,
    institutionId: requiredString,
    purpose: { type: String, required: true, enum: ['revocation'] },
    /** Base64url of the raw (uncompressed) bitstring. */
    bits: requiredString,
    /** Indices already handed out; new credentials get a random unused one. */
    usedIndices: { type: [{ type: Number, min: 0 }], required: true },
  },
  { ...modelOptions, collection: 'statusLists' },
);
