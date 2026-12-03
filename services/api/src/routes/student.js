import { Router } from 'express';
import { z } from 'zod';
import { GRANT_CATEGORIES } from '../domain/categories.js';
import { SAMPLE_SCENARIOS } from '../identity/aadhaar-ovse.js';
import { forbidden, notFound } from '../lib/errors.js';
import { VPA_PATTERN } from '../payments/upi-simulator.js';
import { grantView, transactionView } from '../services/views.js';
import { currentUser, idParam, parse, text } from './middleware.js';

const presentSchema = z.strictObject({
  credentialId: idParam,
  disclose: z.array(z.string().regex(/^[A-Za-z]{1,40}$/)).max(20),
  nonce: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/),
  audience: z.url().max(300),
});

const verifySchema = z.strictObject({
  challengeId: idParam,
  presentation: z.string().min(10).max(20_000),
  consentAccepted: z.boolean(),
  termsHash: z.string().regex(/^[a-f0-9]{64}$/),
});

const identitySchema = z.strictObject({
  challengeId: idParam,
  aadhaarConsent: z.boolean(),
  proof: z.string().min(10).max(20_000),
});

const sampleProofSchema = z.strictObject({
  scenario: z.enum(SAMPLE_SCENARIOS).default('MATCH'),
});

const paymentSchema = z.strictObject({
  merchantVpa: z.string().trim().max(255).regex(VPA_PATTERN, 'Enter a valid UPI ID, e.g. name@bank'),
  amountPaise: z.number().int().min(100).max(1_000_000_000),
  category: z.enum(GRANT_CATEGORIES),
  note: text(0, 140).optional(),
});

export function studentRoutes(ctx) {
  const router = Router();

  const student = async (res) => {
    const user = currentUser(res);
    const record = user.studentId ? await ctx.store.get('students', user.studentId) : undefined;
    if (!record) throw forbidden();
    return { user, record };
  };

  router.get('/overview', async (_req, res) => {
    const { record } = await student(res);
    const institution = await ctx.grants.institution(record.institutionId);
    const now = ctx.clock();
    const credentials = await Promise.all(
      (await ctx.wallet.list(record.id)).map(async (c) => {
        const issued = await ctx.store.get('issuedCredentials', c.credentialId);
        return { ...c, status: issued?.status ?? 'UNKNOWN', revokedAt: issued?.revokedAt ?? null, revocationReason: issued?.revocationReason ?? null };
      }),
    );
    res.json({
      student: {
        id: record.id,
        name: `${record.givenName} ${record.familyName}`,
        programme: record.programme,
        institution: institution.name,
        enrolmentFrom: record.enrolmentFrom,
        enrolmentUntil: record.enrolmentUntil,
      },
      grants: (await ctx.grants.listForStudent(record.id)).map((g) => grantView(g, institution, now)),
      wallet: { holderDid: (await ctx.wallet.holder(record.id)).did, credentials },
    });
  });

  router.get('/grants/:grantId', async (req, res) => {
    const { user } = await student(res);
    const grant = await ctx.grants.getForStudent(user, parse(idParam, req.params.grantId));
    res.json({
      grant: grantView(grant, await ctx.grants.institution(grant.institutionId), ctx.clock()),
      transactions: (await ctx.payments.listForGrant(grant.id)).map((t) => transactionView(t, 'student')),
    });
  });

  router.post('/grants/:grantId/eligibility/request', async (req, res) => {
    const { user } = await student(res);
    res.json(await ctx.grants.requestEligibility(user, parse(idParam, req.params.grantId)));
  });

  // Aadhaar offline verification (OVSE) of the beneficiary, required before every activation.
  router.post('/grants/:grantId/eligibility/identity', async (req, res) => {
    const { user } = await student(res);
    const body = parse(identitySchema, req.body);
    res.json({ identity: await ctx.grants.verifyIdentity(user, parse(idParam, req.params.grantId), body) });
  });

  // Prototype only: a sample Aadhaar offline proof signed by the simulated UIDAI, in place of the
  // student downloading one from UIDAI. Not available with a real UIDAI provider.
  router.post('/aadhaar/sample-proof', async (req, res) => {
    const { record } = await student(res);
    if (ctx.ovse.id !== 'SIMULATED') throw notFound('Sample Aadhaar proofs exist only with the simulated UIDAI');
    const { scenario } = parse(sampleProofSchema, req.body ?? {});
    res.json({ proof: ctx.ovse.createSampleProof(record, scenario), simulated: true, scenario });
  });

  // The wallet is simulated server-side for the prototype; see vc/wallet.js.
  router.post('/wallet/present', async (req, res) => {
    const { record } = await student(res);
    const body = parse(presentSchema, req.body);
    if (body.audience !== ctx.verifierAudience) throw notFound('Unknown verifier');
    const presentation = await ctx.wallet.present(record.id, body.credentialId, body.disclose, {
      nonce: body.nonce,
      audience: body.audience,
    });
    res.json({ presentation, disclosed: body.disclose });
  });

  router.post('/grants/:grantId/eligibility/verify', async (req, res) => {
    const { user } = await student(res);
    const body = parse(verifySchema, req.body);
    const { grant, verification } = await ctx.grants.verifyEligibility(user, parse(idParam, req.params.grantId), body);
    res.json({ grant: grantView(grant, await ctx.grants.institution(grant.institutionId), ctx.clock()), verification });
  });

  // Runs the checks without recording or paying, so the student can confirm first.
  router.post('/grants/:grantId/payments/preview', async (req, res) => {
    const { user } = await student(res);
    const body = parse(paymentSchema, req.body);
    res.json({ preview: await ctx.payments.preview(user, parse(idParam, req.params.grantId), body) });
  });

  router.post('/grants/:grantId/payments', async (req, res) => {
    const { user } = await student(res);
    const body = parse(paymentSchema, req.body);
    const txn = await ctx.payments.initiate(user, parse(idParam, req.params.grantId), body);
    const grant = await ctx.store.get('grants', txn.grantId);
    res.status(201).json({
      transaction: transactionView(txn, 'student'),
      grant: grantView(grant, await ctx.grants.institution(grant.institutionId), ctx.clock()),
    });
  });

  router.post('/grants/:grantId/withdraw-consent', async (req, res) => {
    const { user } = await student(res);
    const grant = await ctx.grants.withdrawConsent(user, parse(idParam, req.params.grantId));
    res.json({ grant: grantView(grant, await ctx.grants.institution(grant.institutionId), ctx.clock()) });
  });

  return router;
}
