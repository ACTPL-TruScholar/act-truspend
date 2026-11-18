import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const API_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const bool = z
  .enum(['true', 'false', '1', '0'])
  .transform((v) => v === 'true' || v === '1')
  .optional();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(0).max(65535).default(4000),
  DATA_DIR: z.string().optional(),
  PUBLIC_BASE_URL: z.url().default('http://localhost:5173'),
  WEB_DIST_DIR: z.string().optional(),

  MONGODB_URI: z
    .string()
    .regex(/^mongodb(\+srv)?:\/\//, 'Must be a mongodb:// or mongodb+srv:// URI')
    .optional(),
  MONGODB_DB: z
    .string()
    .regex(/^[A-Za-z0-9_-]{1,63}$/)
    .optional(),
  MONGODB_MAX_POOL_SIZE: z.coerce.number().int().min(1).max(500).default(10),

  LEDGER_MODE: z.enum(['local', 'fabric']).default('local'),
  FABRIC_PEER_ENDPOINT: z.string().optional(),
  FABRIC_PEER_HOST_ALIAS: z.string().optional(),
  FABRIC_TLS_CERT_PATH: z.string().optional(),
  FABRIC_MSP_ID: z.string().optional(),
  FABRIC_CERT_PATH: z.string().optional(),
  FABRIC_KEY_PATH: z.string().optional(),
  FABRIC_CHANNEL: z.string().default('truspend-channel'),
  FABRIC_CHAINCODE: z.string().default('truspend'),

  GUARDIAN_AI_URL: z.url().default('http://127.0.0.1:8001'),
  GUARDIAN_AI_TIMEOUT_MS: z.coerce.number().int().min(100).max(30000).default(2000),

  UPI_SIM_LATENCY_MS: z.coerce.number().int().min(0).max(10000).default(400),
  UPI_SIM_FAIL_VPAS: z.string().default('quizmaster@demoupi'),

  SESSION_SECRET: z.string().min(32).optional(),
  PSEUDONYM_KEY: z.string().min(32).optional(),
  DEMO_PASSWORD: z.string().min(8).optional(),
  ALLOW_DEMO_RESET: bool,
});

/**
 * Reads configuration from the environment. `dataDir: null` (tests) keeps keys and the local
 * ledger in memory.
 */
export function loadConfig(source = process.env, overrides = {}) {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`Invalid configuration:\n${z.prettifyError(parsed.error)}`);
  }
  const env = parsed.data;

  let fabric = null;
  if (env.LEDGER_MODE === 'fabric') {
    const required = ['FABRIC_PEER_ENDPOINT', 'FABRIC_TLS_CERT_PATH', 'FABRIC_MSP_ID', 'FABRIC_CERT_PATH', 'FABRIC_KEY_PATH'];
    const missing = required.filter((k) => !env[k]);
    if (missing.length) throw new Error(`LEDGER_MODE=fabric requires: ${missing.join(', ')}`);
    fabric = {
      peerEndpoint: env.FABRIC_PEER_ENDPOINT,
      peerHostAlias: env.FABRIC_PEER_HOST_ALIAS ?? env.FABRIC_PEER_ENDPOINT.split(':')[0],
      tlsCertPath: env.FABRIC_TLS_CERT_PATH,
      mspId: env.FABRIC_MSP_ID,
      certPath: env.FABRIC_CERT_PATH,
      keyPath: env.FABRIC_KEY_PATH,
      channel: env.FABRIC_CHANNEL,
      chaincode: env.FABRIC_CHAINCODE,
    };
  }

  const config = {
    env: env.NODE_ENV,
    host: env.HOST,
    port: env.PORT,
    dataDir: path.resolve(API_ROOT, env.DATA_DIR ?? '.data'),
    // Off-chain records. DRUNIX mode uses the TruSpend database; the local ledger simulator gets its
    // own, so data that refers to one ledger never mixes with the other.
    mongo: {
      uri: env.MONGODB_URI ?? 'mongodb://localhost:27017',
      dbName: env.MONGODB_DB ?? (env.LEDGER_MODE === 'fabric' ? 'TruSpend' : 'TruSpend_local'),
      maxPoolSize: env.MONGODB_MAX_POOL_SIZE,
    },
    publicBaseUrl: env.PUBLIC_BASE_URL.replace(/\/$/, ''),
    webDistDir: env.WEB_DIST_DIR ? path.resolve(API_ROOT, env.WEB_DIST_DIR) : null,
    ledgerMode: env.LEDGER_MODE,
    fabric,
    guardianUrl: env.GUARDIAN_AI_URL.replace(/\/$/, ''),
    guardianTimeoutMs: env.GUARDIAN_AI_TIMEOUT_MS,
    upiLatencyMs: env.UPI_SIM_LATENCY_MS,
    upiFailVpas: env.UPI_SIM_FAIL_VPAS.split(',')
      .map((v) => v.trim())
      .filter(Boolean),
    secrets: { sessionSecret: env.SESSION_SECRET, pseudonymKey: env.PSEUDONYM_KEY, demoPassword: env.DEMO_PASSWORD },
    // Off by default in production; a hosted demo with synthetic data only may opt in explicitly.
    allowDemoReset: env.ALLOW_DEMO_RESET ?? env.NODE_ENV !== 'production',
    ...overrides,
  };

  if (config.env === 'production') {
    const missing = ['sessionSecret', 'pseudonymKey'].filter((k) => !config.secrets[k]);
    if (missing.length) throw new Error(`Production requires SESSION_SECRET and PSEUDONYM_KEY to be set (missing: ${missing.join(', ')})`);
    if (!env.MONGODB_URI) throw new Error('Production requires MONGODB_URI (an authenticated MongoDB connection string)');
  }
  return config;
}
