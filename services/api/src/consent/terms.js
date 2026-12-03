import { hashRecord } from '../lib/canonical.js';
import { formatDateIst, formatInr } from '../lib/format.js';

export const TERMS_VERSION = 'TRUSPEND-CONSENT-2026.2';

/**
 * The consent notice a student accepts before a grant is activated. It names the data fiduciary,
 * purpose, data items, retention and rights, in line with the DPDP Act, 2023. The wording is a
 * prototype draft and needs legal review before use with real students.
 */
export function consentTerms(grant, institution) {
  const sections = [
    {
      heading: 'Who is asking',
      body: `${institution.name} administers this grant and is the data fiduciary. TruSpend operates the verification and consent platform on the institution's behalf.`,
    },
    {
      heading: 'Purpose',
      body: `To verify that you are eligible for the ${grant.programName} (${formatInr(grant.amountPaise)}, valid until ${formatDateIst(grant.validUntil)}) and to administer payments made with it. Your data is used for no other purpose.`,
    },
    {
      heading: 'What is shared',
      body: 'Only the credential attributes you choose to disclose: your enrolment status and grant eligibility are required; your programme is optional. For each payment made with this grant: the merchant, amount, purpose category, time and the decision taken.',
    },
    {
      heading: 'What is not collected',
      body: 'Your other bank or UPI transactions, academic records beyond the attributes you disclose, and any behavioural profile. Payments outside this grant are never visible to the institution.',
    },
    {
      heading: 'Shared ledger',
      body: 'Grant, consent and payment decisions are recorded on the DRUNIX shared ledger as pseudonymous references and cryptographic hashes. Your name, student ID and credential are never written to the ledger.',
    },
    {
      heading: 'Automated checks',
      body: 'Each payment is checked against the grant rules and AI-Powered Risk Intelligence signals. Payments that are flagged or need approval are reviewed by an authorised person at the institution, and you can see the reason for every decision.',
    },
    {
      heading: 'Retention',
      body: "Grant records are kept for the life of the grant and the institution's audit retention period, then deleted or anonymised. Ledger entries contain no personal data.",
    },
    {
      heading: 'Your rights',
      body: "You can see your grant data at any time, ask for corrections, and withdraw consent. Withdrawing closes the grant for further payments; completed payments stay on the audit record. Grievances go to the institution's grievance officer.",
    },
  ];
  return {
    version: TERMS_VERSION,
    title: `Consent for ${grant.programName}`,
    sections,
    hash: hashRecord({ version: TERMS_VERSION, grantId: grant.id, sections }),
  };
}
