import { Schema } from 'mongoose';
import { modelOptions, recordId, requiredString, revision } from './common.js';

/** A university or college that runs grant programmes and issues eligibility credentials. */
export const institutionSchema = new Schema(
  {
    id: recordId,
    _rev: revision,
    name: requiredString,
    shortName: requiredString,
    /** DID of the institution's credential issuer, registered on DRUNIX. */
    issuerDid: { ...requiredString, unique: true },
    /** Grant disbursement account. Payments are debited here by its PSP; TruSpend never holds funds. */
    disbursementVpa: requiredString,
    /** Sponsoring organisation; its auditors may view this institution's programme. */
    sponsorName: requiredString,
  },
  { ...modelOptions, collection: 'institutions' },
);

institutionSchema.index({ sponsorName: 1 });
