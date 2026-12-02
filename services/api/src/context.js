import { AuthService } from './auth/auth.js';
import { GuardianClient } from './guardian/client.js';
import { KeyStore } from './lib/keystore.js';
import { KeyedMutex } from './lib/mutex.js';
import { createLedger } from './ledger/index.js';
import { LocalDrunixLedger } from './ledger/local-drunix.js';
import { SimulatedUpiRail } from './payments/upi-simulator.js';
import { seedDemoData } from './seed/seed.js';
import { AuditService } from './services/audit.js';
import { SimulatedOvseProvider } from './identity/aadhaar-ovse.js';
import { GrantService } from './services/grants.js';
import { MerchantRegistry } from './services/merchants.js';
import { PaymentService } from './services/payments.js';
import { Pseudonymiser } from './services/pseudonyms.js';
import { Store } from './store/store.js';
import { IssuerService } from './vc/issuer.js';
import { VerifierService } from './vc/verifier.js';
import { WalletService } from './vc/wallet.js';
import { StudentService } from './services/students.js';

export async function createContext(config, overrides = {}) {
  const clock = overrides.clock ?? (() => new Date());
  const store = await Store.connect(config.mongo);
  const keys = new KeyStore(config);
  let ledger;
  try {
    ledger = await createLedger(config, keys, store, clock);
  } catch (err) {
    await store.close();
    throw err;
  }
  const issuer = new IssuerService(store, keys, config.publicBaseUrl);
  const wallet = new WalletService(store);
  const verifier = new VerifierService(ledger, (url) => issuer.resolveStatusList(url), clock, (did) => issuer.resolveDidDocument(did));
  const guardian = overrides.guardian ?? new GuardianClient(config.guardianUrl, config.guardianTimeoutMs);
  const rail = overrides.rail ?? new SimulatedUpiRail(config.upiLatencyMs, config.upiFailVpas);
  const merchants = new MerchantRegistry(store);
  const pseudonyms = new Pseudonymiser(keys.material.pseudonymKey);
  const mutex = new KeyedMutex();
  const verifierAudience = `${config.publicBaseUrl}/api/verifier`;

  const ovse = new SimulatedOvseProvider(keys, clock);
  const grants = new GrantService({ store, ledger, wallet, verifier, pseudonyms, mutex, clock, verifierAudience, ovse });
  const payments = new PaymentService({ store, ledger, guardian, verifier, rail, merchants, pseudonyms, grants, mutex, clock });
  grants.attachPayments(payments);

  const ctx = {
    config,
    clock,
    store,
    keys,
    ledger,
    issuer,
    wallet,
    verifier,
    guardian,
    rail,
    merchants,
    grants,
    payments,
    audit: new AuditService(store, ledger),
    auth: new AuthService(store, keys.material.sessionSecret, keys.material.demoPassword),
    verifierAudience,
    ovse,
    close: async () => {
      await ledger.close();
      await store.close();
    },
  };
  ctx.students = new StudentService({ store, issuer, wallet, mutex, clock, auth: ctx.auth });
  try {
    if ((overrides.seed ?? true) && (await store.isEmpty())) await seedDemoData(ctx);
  } catch (err) {
    await ctx.close();
    throw err;
  }
  return ctx;
}

/** Wipes off-chain data and (in local mode) the ledger, then reseeds. Keys are kept. */
export async function resetDemo(ctx) {
  await ctx.store.clear();
  if (ctx.ledger instanceof LocalDrunixLedger) ctx.ledger.reset();
  await seedDemoData(ctx);
}
