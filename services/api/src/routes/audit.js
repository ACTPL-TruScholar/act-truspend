import { Router } from 'express';
import { z } from 'zod';
import { currentUser, idParam, parse } from './middleware.js';

const eventQuery = z.strictObject({
  grantId: idParam.optional(),
  txnRef: idParam.optional(),
  eventType: z
    .string()
    .regex(/^[A-Za-z]{3,40}$/)
    .optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
});

export function auditRoutes(ctx) {
  const router = Router();

  /** Institution admins see their institution; auditors see institutions their organisation sponsors. */
  const scopeOf = async (res) => {
    const user = currentUser(res);
    if (user.role === 'institution_admin') return { institutionIds: [user.institutionId] };
    const sponsored = await ctx.store.find('institutions', { sponsorName: user.organisation });
    return { institutionIds: sponsored.map((i) => i.id) };
  };

  router.get('/summary', async (_req, res) => {
    const scope = await scopeOf(res);
    const institutions = await ctx.store.find('institutions', { id: { $in: scope.institutionIds } }, { sort: { name: 1 } });
    res.json({
      institutions: institutions.map((i) => ({ id: i.id, name: i.name, issuerDid: i.issuerDid })),
      summary: await ctx.audit.summary(scope),
      ledger: { mode: ctx.ledger.mode, network: ctx.ledger.networkName },
    });
  });

  router.get('/events', async (req, res) => {
    const filter = parse(eventQuery, req.query);
    res.json({ events: await ctx.audit.events(filter, await scopeOf(res)) });
  });

  router.get('/blocks', async (req, res) => {
    const { limit } = parse(z.strictObject({ limit: z.coerce.number().int().min(1).max(200).optional() }), req.query);
    res.json({ blocks: await ctx.audit.blocks(limit ?? 50) });
  });

  router.get('/integrity', async (_req, res) => {
    res.json(await ctx.audit.integrity());
  });

  router.get('/transactions/:txnRef/verify', async (req, res) => {
    res.json(await ctx.audit.verifyTransaction(parse(idParam, req.params.txnRef), await scopeOf(res)));
  });

  router.get('/grants/:grantId', async (req, res) => {
    res.json(await ctx.audit.grantLedger(parse(idParam, req.params.grantId), await scopeOf(res)));
  });

  return router;
}
