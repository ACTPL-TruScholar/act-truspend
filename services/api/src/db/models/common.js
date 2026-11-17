// Settings and field definitions shared by every TruSpend model.

/**
 * - strict 'throw': a field the schema does not define is an error instead of being dropped
 *   silently. Decision records and consent policies are hashed onto DRUNIX, so a lost field would
 *   break audit verification.
 * - minimize false: keep empty objects such as `categoryLimitsPaise: {}`; they are part of those hashes.
 * - no __v: `_rev` (see store.js) handles concurrent updates.
 */
export const modelOptions = { strict: 'throw', minimize: false, versionKey: false };

/** Embedded documents: same rules, and no `_id` of their own. */
export const embeddedOptions = { _id: false, strict: 'throw', minimize: false };

/** Case-insensitive comparison, for usernames and UPI IDs. */
export const CASE_INSENSITIVE = { locale: 'en', strength: 2 };

const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?Z$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Timestamps are kept as ISO 8601 UTC strings, exactly as they appear in hashed records. */
export const timestamp = (required = true) => ({
  type: String,
  required,
  match: [ISO_TIMESTAMP, '{PATH} must be an ISO 8601 UTC timestamp'],
});

/** Calendar dates (YYYY-MM-DD). */
export const calendarDate = { type: String, required: true, match: [ISO_DATE, '{PATH} must be a YYYY-MM-DD date'] };

export const requiredString = { type: String, required: true, trim: true };

/** Every record carries its own string ID (e.g. GRANT-…, STU-…), unique within its collection. */
export const recordId = { type: String, required: true, unique: true, immutable: true };

/** Revision counter for optimistic concurrency; never returned to callers. */
export const revision = { type: Number, required: true, default: 0, min: 0 };

export const hexHash = { type: String, required: true, match: [/^[a-f0-9]{64}$/, '{PATH} must be a SHA-256 hex digest'] };

export const paise = (required = true) => ({
  type: Number,
  required,
  min: 0,
  validate: { validator: (v) => v == null || Number.isInteger(v), message: '{PATH} must be whole paise' },
});
