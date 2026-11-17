const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 });

/** ₹ with Indian digit grouping, e.g. 12500000 paise → "₹1,25,000". */
export function formatInr(paise) {
  return inr.format(paise / 100);
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** Calendar date in IST as YYYY-MM-DD — used for per-day limits. */
export function istDateKey(date) {
  return new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** DD-MM-YYYY in IST, for user-facing messages. */
export function formatDateIst(iso) {
  const [y, m, d] = istDateKey(typeof iso === 'string' ? new Date(iso) : iso).split('-');
  return `${d}-${m}-${y}`;
}

export function addMonths(date, months) {
  const out = new Date(date.getTime());
  const day = out.getUTCDate();
  out.setUTCMonth(out.getUTCMonth() + months);
  // Clamp to month end (31 Jan + 1 month → 28/29 Feb, not 3 Mar).
  if (out.getUTCDate() < day) out.setUTCDate(0);
  return out;
}

export const DAY_MS = 24 * 60 * 60 * 1000;
