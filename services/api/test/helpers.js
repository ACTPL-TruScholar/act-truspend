import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createContext } from '../src/context.js';
import { SimulatedUpiRail } from '../src/payments/upi-simulator.js';
import { Store } from '../src/store/store.js';

export const DEMO_PASSWORD = 'test-demo-password';

// Tests need a MongoDB server (default: local) and use one database, TruSpend_test, which is emptied
// rather than dropped. Creating and dropping databases makes MongoDB open a file per collection and
// index and keep them open for a while, which can exhaust a low open-files limit. Test files run one
// at a time (--test-concurrency=1), so they can share it; do not run two test runs at once.
const TEST_MONGO = {
  uri: process.env.MONGODB_TEST_URI ?? 'mongodb://localhost:27017',
  dbName: process.env.MONGODB_TEST_DB ?? 'TruSpend_test',
  maxPoolSize: 5,
};
let shared = null;

export const testMongo = () => ({ ...TEST_MONGO });

/** This file's store, emptied for the caller. One connection pool per file, closed by closeTestDatabase(). */
export async function openTestStore() {
  shared ??= await Store.connect(testMongo());
  await shared.clear();
  return shared;
}

/** Empties the test database and closes the store; register with after() in each test file. */
export async function closeTestDatabase() {
  const store = await openTestStore();
  shared = null;
  await store.close();
}

/** Deterministic AI-Powered Risk Intelligence stand-in: unverified/unknown merchants score high, everything else low. */
export class FakeGuardian {
  available = true;
  requests = [];

  async assess(request) {
    this.requests.push(request);
    if (!this.available) return { ok: false, reason: 'AI-Powered Risk Intelligence is unreachable' };
    const risky = !request.merchant.verified;
    const assessment = {
      risk_score: risky ? 72 : 8,
      risk_level: risky ? 'HIGH' : 'LOW',
      signals: risky ? [{ code: 'UNVERIFIED_MERCHANT', severity: 'HIGH', points: 30, message: 'Merchant is not verified.' }] : [],
      anomaly: { score: risky ? 0.9 : 0.1, is_anomalous: risky, points: risky ? 20 : 0, contributors: [] },
      summary: risky ? 'High risk: unverified merchant.' : 'Low risk.',
      model_version: 'fake-guardian/1',
      assessed_at: new Date().toISOString(),
    };
    return { ok: true, assessment };
  }

  async health() {
    return { reachable: this.available, modelVersion: 'fake-guardian/1' };
  }
}

/** Boots the full API on a throwaway test database (no files), with a fake AI-Powered Risk Intelligence and an instant UPI simulator. */
export async function startHarness(options = {}) {
  const config = loadConfig(
    { NODE_ENV: 'test', DEMO_PASSWORD, PUBLIC_BASE_URL: 'http://localhost:5173' },
    { dataDir: null, mongo: testMongo() },
  );
  // Start from an empty database, so the context seeds fresh demo data.
  await openTestStore();
  const guardian = new FakeGuardian();
  const ctx = await createContext(config, {
    guardian,
    rail: new SimulatedUpiRail(0, ['quizmaster@demoupi']),
    clock: options.clock,
  });
  const server = createApp(ctx).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', () => resolve()));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const client = (token) => {
    const call = async (method, path, body) => {
      const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: body === undefined ? (method === 'GET' ? undefined : '{}') : JSON.stringify(body),
      });
      const text = await response.text();
      return { status: response.status, body: text ? JSON.parse(text) : null };
    };
    return {
      get: (path) => call('GET', path),
      post: (path, body) => call('POST', path, body),
      put: (path, body) => call('PUT', path, body),
    };
  };

  return {
    ctx,
    guardian,
    baseUrl,
    async login(username, password = DEMO_PASSWORD) {
      const res = await client().post('/api/auth/login', { username, password, issueBearerToken: true });
      if (res.status !== 200) throw new Error(`login failed for ${username}: ${JSON.stringify(res.body)}`);
      return client(res.body.token);
    },
    async close() {
      await new Promise((resolve) => server.close(() => resolve()));
      await ctx.close();
    },
  };
}

/** Aadhaar offline verification with a simulated UIDAI sample proof; returns the identity response. */
export async function verifyAadhaar(student, grantId, challengeId, scenario = 'MATCH') {
  const sample = await student.post('/api/student/aadhaar/sample-proof', { scenario });
  return student.post(`/api/student/grants/${grantId}/eligibility/identity`, { challengeId, aadhaarConsent: true, proof: sample.body.proof });
}

/**
 * Runs the student's eligibility journey end to end and returns the verify response. `aadhaar` is the
 * sample proof scenario for the Aadhaar step, or null to skip that step.
 */
export async function verifyEligibility(student, grantId, disclose = ['enrolmentStatus', 'learningGrantEligible'], aadhaar = 'MATCH') {
  const overview = await student.get('/api/student/overview');
  const credentialId = overview.body.wallet.credentials[0].credentialId;
  const request = await student.post(`/api/student/grants/${grantId}/eligibility/request`);
  if (aadhaar) await verifyAadhaar(student, grantId, request.body.challengeId, aadhaar);
  const presented = await student.post('/api/student/wallet/present', {
    credentialId,
    disclose,
    nonce: request.body.nonce,
    audience: request.body.audience,
  });
  return student.post(`/api/student/grants/${grantId}/eligibility/verify`, {
    challengeId: request.body.challengeId,
    presentation: presented.body.presentation,
    consentAccepted: true,
    termsHash: request.body.terms.hash,
  });
}
