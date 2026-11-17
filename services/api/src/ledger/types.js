export const EVENT_FOR_FN = {
  RegisterIssuer: 'IssuerRegistered',
  RevokeIssuer: 'IssuerRevoked',
  CreateGrant: 'GrantCreated',
  UpdateConsentPolicy: 'ConsentPolicyUpdated',
  ActivateGrant: 'GrantActivated',
  RecordDecision: 'TransactionDecided',
  RecordReview: 'TransactionReviewed',
  RecordUtilisation: 'UtilisationRecorded',
  UpdateGrantStatus: 'GrantStatusChanged',
};

export class LedgerError extends Error {
  code;
  detail;

  constructor(code, detail) {
    super(`${code}: ${detail}`);
    this.name = 'LedgerError';
    this.code = code;
    this.detail = detail;
  }
}
