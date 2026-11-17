import { challengeSchema } from './challenge.js';
import { consentVersionSchema } from './consent-version.js';
import { grantSchema } from './grant.js';
import { institutionSchema } from './institution.js';
import { issuedCredentialSchema } from './issued-credential.js';
import { ledgerIndexSchema } from './ledger-index.js';
import { merchantSchema } from './merchant.js';
import { statusListSchema } from './status-list.js';
import { studentSchema } from './student.js';
import { transactionSchema } from './transaction.js';
import { userSchema } from './user.js';
import { walletSchema } from './wallet.js';

/** Model name and schema for every collection, keyed by the collection name the services use. */
export const SCHEMAS = {
  institutions: ['Institution', institutionSchema],
  users: ['User', userSchema],
  students: ['Student', studentSchema],
  merchants: ['Merchant', merchantSchema],
  grants: ['Grant', grantSchema],
  consentVersions: ['ConsentVersion', consentVersionSchema],
  transactions: ['Transaction', transactionSchema],
  challenges: ['Challenge', challengeSchema],
  issuedCredentials: ['IssuedCredential', issuedCredentialSchema],
  statusLists: ['StatusList', statusListSchema],
  wallets: ['Wallet', walletSchema],
  ledgerIndex: ['LedgerIndexEntry', ledgerIndexSchema],
};

/** Registers every model on a connection; returns them keyed by collection name. */
export function defineModels(connection) {
  return Object.fromEntries(Object.entries(SCHEMAS).map(([collection, [name, schema]]) => [collection, connection.model(name, schema)]));
}
