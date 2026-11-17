const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 });
const inrCompact = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', notation: 'compact', maximumFractionDigits: 1 });

/** ₹ with Indian digit grouping: 1000000 paise → ₹10,000. */
export const formatInr = (paise: number) => inr.format(paise / 100);
export const formatInrCompact = (paise: number) => (paise >= 1_00_000_00 ? inrCompact.format(paise / 100) : formatInr(paise));

const IST = 'Asia/Kolkata';
const dateParts = new Intl.DateTimeFormat('en-GB', { timeZone: IST, day: '2-digit', month: '2-digit', year: 'numeric' });
const timeParts = new Intl.DateTimeFormat('en-GB', { timeZone: IST, hour: '2-digit', minute: '2-digit', hour12: false });

/** DD-MM-YYYY in IST. */
export function formatDate(iso: string): string {
  const p = Object.fromEntries(dateParts.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.day}-${p.month}-${p.year}`;
}

/** DD-MM-YYYY HH:mm IST. */
export const formatDateTime = (iso: string) => `${formatDate(iso)} ${timeParts.format(new Date(iso))}`;

export const shortHash = (hash: string | null | undefined, length = 10) => (hash ? `${hash.slice(0, length)}…` : '—');

export const rupeesToPaise = (value: string) => Math.round(Number.parseFloat(value) * 100);
export const paiseToRupees = (paise: number) => String(paise / 100);

export const CLAIM_LABELS: Record<string, string> = {
  givenName: 'Given name',
  familyName: 'Family name',
  studentId: 'Student ID',
  dateOfBirth: 'Date of birth',
  programme: 'Programme',
  yearOfStudy: 'Year of study',
  enrolmentStatus: 'Enrolment status',
  learningGrantEligible: 'Learning grant eligibility',
  cgpa: 'CGPA',
  scholarshipCategory: 'Scholarship category',
  email: 'Email',
  phone: 'Phone',
  department: 'Department',
  enrolmentFrom: 'Enrolment starts',
  enrolmentUntil: 'Enrolment ends',
};

export const formatClaimValue = (value: unknown) => (typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value));
