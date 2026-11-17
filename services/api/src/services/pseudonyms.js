import { createHmac } from 'node:crypto';

/**
 * Keyed pseudonyms for ledger records. Without the key (held off-chain by the operator),
 * ledger participants cannot link a reference back to a student or administrator.
 */
export class Pseudonymiser {
  key;

  constructor(key) {
    this.key = key;
  }

  beneficiaryRef(institutionId, studentId) {
    return this.hmac(`beneficiary:${institutionId}:${studentId}`);
  }

  reviewerRef(userId) {
    return `reviewer:${this.hmac(`reviewer:${userId}`).slice(0, 32)}`;
  }

  hmac(value) {
    return createHmac('sha256', this.key).update(value).digest('hex');
  }
}
