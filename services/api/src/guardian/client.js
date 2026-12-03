import { z } from 'zod';
import { logger } from '../lib/logger.js';

const level = z.enum(['LOW', 'MEDIUM', 'HIGH']);
const assessmentSchema = z.object({
  risk_score: z.number().int().min(0).max(100),
  risk_level: level,
  signals: z.array(z.object({ code: z.string(), severity: level, points: z.number(), message: z.string() })),
  anomaly: z.object({
    score: z.number(),
    is_anomalous: z.boolean(),
    points: z.number(),
    contributors: z.array(
      z.object({ feature: z.string(), value: z.number(), typical_range: z.tuple([z.number(), z.number()]), message: z.string() }),
    ),
  }),
  summary: z.string(),
  model_version: z.string(),
  assessed_at: z.string(),
});

/** HTTP client for the AI-Powered Risk Intelligence service. Any failure is reported, never thrown, so callers can fail safe. */
export class GuardianClient {
  baseUrl;
  timeoutMs;

  constructor(baseUrl, timeoutMs) {
    this.baseUrl = baseUrl;
    this.timeoutMs = timeoutMs;
  }

  async assess(request) {
    try {
      const response = await fetch(`${this.baseUrl}/v1/assess`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (!response.ok) {
        logger.warn('AI-Powered Risk Intelligence returned an error', { status: response.status, txnRef: request.txn_ref });
        return { ok: false, reason: `AI-Powered Risk Intelligence responded with HTTP ${response.status}` };
      }
      const parsed = assessmentSchema.safeParse(await response.json());
      if (!parsed.success) return { ok: false, reason: 'AI-Powered Risk Intelligence response did not match the expected contract' };
      return { ok: true, assessment: parsed.data };
    } catch (err) {
      const reason = err.name === 'TimeoutError' ? `AI-Powered Risk Intelligence did not respond within ${this.timeoutMs} ms` : 'AI-Powered Risk Intelligence is unreachable';
      logger.warn('AI-Powered Risk Intelligence assessment failed', { txnRef: request.txn_ref, reason });
      return { ok: false, reason };
    }
  }

  async health() {
    try {
      const response = await fetch(`${this.baseUrl}/health`, { signal: AbortSignal.timeout(this.timeoutMs) });
      if (!response.ok) return { reachable: false, modelVersion: null };
      const body = await response.json();
      return { reachable: true, modelVersion: body.model_version ?? null };
    } catch {
      return { reachable: false, modelVersion: null };
    }
  }
}
