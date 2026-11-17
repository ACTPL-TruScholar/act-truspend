import { Schema } from 'mongoose';
import { MERCHANT_CATEGORIES } from '../../domain/categories.js';
import { CASE_INSENSITIVE, calendarDate, modelOptions, recordId, requiredString, revision } from './common.js';

/** TruSpend's merchant registry. Payee UPI IDs not listed here are treated as unregistered. */
export const merchantSchema = new Schema(
  {
    id: recordId,
    _rev: revision,
    name: requiredString,
    vpa: requiredString,
    /** Merchant category code. */
    mcc: { type: String, required: true, match: [/^\d{4}$/, '{PATH} must be a 4-digit MCC'] },
    category: { type: String, required: true, enum: MERCHANT_CATEGORIES },
    verified: { type: Boolean, required: true },
    registeredOn: calendarDate,
    city: requiredString,
  },
  { ...modelOptions, collection: 'merchants' },
);

merchantSchema.index({ vpa: 1 }, { unique: true, collation: CASE_INSENSITIVE });
