import { Schema } from 'mongoose';
import { modelOptions, recordId, requiredString, revision, timestamp } from './common.js';

/**
 * Off-chain index of DRUNIX events, written when a transaction commits, so the audit view can
 * list events (the Fabric Gateway has no "list" query). The ledger itself stays authoritative.
 */
export const ledgerIndexSchema = new Schema(
  {
    id: recordId,
    _rev: revision,
    txId: requiredString,
    blockNumber: { type: Number, min: 0, default: undefined },
    timestamp: timestamp(),
    /** Chaincode function, e.g. RecordDecision. */
    fn: requiredString,
    eventType: requiredString,
    grantId: String,
    txnRef: String,
    /** The chaincode's result document, as returned. */
    data: { type: Schema.Types.Mixed, required: true },
  },
  { ...modelOptions, collection: 'ledgerIndex' },
);

ledgerIndexSchema.index({ timestamp: -1 });
ledgerIndexSchema.index({ grantId: 1, timestamp: -1 });
ledgerIndexSchema.index({ txnRef: 1 });
ledgerIndexSchema.index({ eventType: 1, timestamp: -1 });
