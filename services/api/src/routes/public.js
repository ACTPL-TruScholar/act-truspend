import { Router } from 'express';
import { defaultSpendingRules } from '../consent/policy.js';
import { CATEGORY_LABELS, GRANT_CATEGORIES } from '../domain/categories.js';
import { idParam, parse, requireRole } from './middleware.js';

export function publicRoutes(ctx) {
  const router = Router();

  router.get('/health', async (_req, res) => {
    // A read-only chaincode query proves the ledger answers, not just that a client exists.
    const [guardian, ledgerReachable] = await Promise.all([
      ctx.guardian.health(),
      ctx.ledger.query('GetGrantHistory', 'GRANT-HEALTHCHECK').then(
        () => true,
        () => false,
      ),
    ]);
    const databaseReachable = ctx.store.isConnected();
    res.json({
      status: ledgerReachable && databaseReachable ? 'ok' : 'degraded',
      time: ctx.clock().toISOString(),
      ledger: { mode: ctx.ledger.mode, network: ctx.ledger.networkName, reachable: ledgerReachable },
      database: { reachable: databaseReachable },
      guardianAi: guardian,
      paymentRail: ctx.rail.name,
    });
  });

  // Issuer endpoints are public by design: verifiers must be able to resolve keys and status lists.
  router.get('/issuer/:institutionId/did.json', async (req, res) => {
    res.json(await ctx.issuer.didDocument(parse(idParam, req.params.institutionId)));
  });

  router.get('/issuer/:institutionId/status/1', async (req, res) => {
    res.type('application/vc+jwt').send(await ctx.issuer.statusListCredential(parse(idParam, req.params.institutionId)));
  });

  router.get('/meta', requireRole('student', 'institution_admin', 'auditor'), (_req, res) => {
    res.json({
      categories: GRANT_CATEGORIES.map((code) => ({ code, label: CATEGORY_LABELS[code] })),
      categoryLabels: CATEGORY_LABELS,
      defaultRules: defaultSpendingRules(),
      ledger: { mode: ctx.ledger.mode, network: ctx.ledger.networkName },
      paymentRail: ctx.rail.name,
      demoResetEnabled: ctx.config.allowDemoReset,
    });
  });

  router.get('/merchants', requireRole('student', 'institution_admin', 'auditor'), async (_req, res) => {
    res.json({ merchants: await ctx.merchants.list() });
  });

  return router;
}
