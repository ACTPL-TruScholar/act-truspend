import { randomInt } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { randomCode } from '../lib/ids.js';

export const VPA_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,254}@[a-zA-Z][a-zA-Z0-9]{1,63}$/;

/**
 * Simulated UPI PSP for the prototype. It returns realistic references (12-digit RRN, UPI
 * transaction ID) after a short delay. Payees listed in `failingVpas` are declined, to
 * demonstrate failure handling. Replace with a sponsor-bank/PSP integration for real payments.
 */
export class SimulatedUpiRail {
  name = 'UPI (simulated PSP)';
  latencyMs;
  failingVpas;

  constructor(latencyMs, failingVpas = []) {
    this.latencyMs = latencyMs;
    this.failingVpas = new Set(failingVpas.map((v) => v.toLowerCase()));
  }

  async pay(request) {
    if (this.latencyMs > 0) await sleep(this.latencyMs);
    const completedAt = new Date().toISOString();
    if (!VPA_PATTERN.test(request.payerVpa) || !VPA_PATTERN.test(request.payeeVpa)) {
      return { status: 'FAILED', completedAt, failureReason: 'Invalid VPA (simulated)' };
    }
    if (this.failingVpas.has(request.payeeVpa.toLowerCase())) {
      return { status: 'FAILED', completedAt, failureReason: "Payee's PSP is unavailable, please try again later (simulated)" };
    }
    return {
      status: 'SUCCESS',
      rrn: String(randomInt(100_000_000_000, 999_999_999_999)),
      upiTxnId: `SIM${randomCode(20)}`,
      completedAt,
    };
  }
}
