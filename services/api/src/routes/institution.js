import { Router } from 'express';
import { z } from 'zod';
import { spendingRulesSchema } from '../consent/policy.js';
import { notFound } from '../lib/errors.js';
import { grantView, transactionView } from '../services/views.js';
import { createStudentSchema } from '../services/students.js';
import { currentUser, idParam, parse, text } from './middleware.js';

const createGrantSchema = z.strictObject({
  studentId: idParam,
  programName: text(3, 80),
  amountPaise: z.number().int().min(100_00).max(10_00_000_00),
  validityMonths: z.number().int().min(1).max(24),
  rules: spendingRulesSchema,
});

const statusSchema = z.strictObject({ status: z.enum(['ACTIVE', 'SUSPENDED', 'CLOSED']), reason: text(3, 200) });
const reviewSchema = z.strictObject({ outcome: z.enum(['APPROVED', 'REJECTED']), note: text(3, 500) });
const issueSchema = z.strictObject({ studentId: idParam });
const revokeSchema = z.strictObject({ reason: text(3, 200) });

export function institutionRoutes(ctx) {
  const router = Router();

  const institutionOf = (res) => ctx.grants.institution(currentUser(res).institutionId);

  /** Loads the students referenced by `records` in one query; returns a lookup by student ID. */
  const studentsFor = async (records) => {
    const ids = [...new Set(records.map((r) => r.studentId))];
    const students = await ctx.store.find('students', { id: { $in: ids } });
    const byId = new Map(students.map((s) => [s.id, s]));
    return (id) => byId.get(id);
  };

  router.get('/overview', async (_req, res) => {
    const institution = await institutionOf(res);
    const recent = await ctx.payments.listForInstitution(institution.id, { limit: 8 });
    const studentOf = await studentsFor(recent);
    res.json({
      institution,
      summary: await ctx.audit.summary({ institutionIds: [institution.id] }),
      recentTransactions: recent.map((t) => transactionView(t, 'institution', studentOf(t.studentId))),
    });
  });

  router.get('/students', async (_req, res) => {
    const institution = await institutionOf(res);
    const students = await ctx.store.find('students', { institutionId: institution.id }, { sort: { id: 1 } });
    const [credentials, grants] = await Promise.all([
      ctx.store.find('issuedCredentials', { institutionId: institution.id }, { sort: { issuedAt: -1 } }),
      ctx.grants.listForInstitution(institution.id),
    ]);
    res.json({
      students: students.map((s) => {
        const latest = credentials.find((c) => c.studentId === s.id);
        return {
          id: s.id,
          name: `${s.givenName} ${s.familyName}`,
          email: s.email,
          dateOfBirth: s.dateOfBirth,
          phone: s.phone,
          department: s.department,
          enrolmentFrom: s.enrolmentFrom,
          enrolmentUntil: s.enrolmentUntil,
          programme: s.programme,
          yearOfStudy: s.yearOfStudy,
          enrolmentStatus: s.enrolmentStatus,
          learningGrantEligible: s.learningGrantEligible,
          credential: latest ? { id: latest.id, status: latest.status, issuedAt: latest.issuedAt, format: latest.format ?? 'vc+sd-jwt' } : null,
          grants: grants.filter((g) => g.studentId === s.id).map((g) => ({ id: g.id, programName: g.programName, status: g.status })),
        };
      }),
    });
  });

  router.post('/students', async (req, res) => {
    res.status(201).json(await ctx.students.create(currentUser(res), parse(createStudentSchema, req.body)));
  });

  router.get('/grants', async (_req, res) => {
    const institution = await institutionOf(res);
    const now = ctx.clock();
    const grants = await ctx.grants.listForInstitution(institution.id);
    const studentOf = await studentsFor(grants);
    res.json({ grants: grants.map((g) => grantView(g, institution, now, studentOf(g.studentId))) });
  });

  router.get('/grants/:grantId', async (req, res) => {
    const user = currentUser(res);
    const grant = await ctx.grants.getForInstitution(user, parse(idParam, req.params.grantId));
    const [institution, student, transactions, versions] = await Promise.all([
      ctx.grants.institution(grant.institutionId),
      ctx.store.get('students', grant.studentId),
      ctx.payments.listForGrant(grant.id),
      ctx.grants.consentVersions(grant.id),
    ]);
    res.json({
      grant: grantView(grant, institution, ctx.clock(), student),
      transactions: transactions.map((t) => transactionView(t, 'institution', student)),
      consentVersions: versions.map((v) => ({
        version: v.version,
        policy: v.policy,
        policyHash: v.policyHash,
        createdAt: v.createdAt,
        ledgerTxId: v.ledgerTxId,
      })),
    });
  });

  router.post('/grants', async (req, res) => {
    const user = currentUser(res);
    const grant = await ctx.grants.createGrant(user, parse(createGrantSchema, req.body));
    res.status(201).json({ grant: await grantResponse(grant) });
  });

  router.put('/grants/:grantId/policy', async (req, res) => {
    const user = currentUser(res);
    const { rules } = parse(z.strictObject({ rules: spendingRulesSchema }), req.body);
    const grant = await ctx.grants.updatePolicy(user, parse(idParam, req.params.grantId), rules);
    res.json({ grant: await grantResponse(grant) });
  });

  router.post('/grants/:grantId/status', async (req, res) => {
    const user = currentUser(res);
    const body = parse(statusSchema, req.body);
    const grant = await ctx.grants.changeStatus(user, parse(idParam, req.params.grantId), body.status, body.reason);
    res.json({ grant: await grantResponse(grant) });
  });

  router.get('/reviews', async (_req, res) => {
    const institution = await institutionOf(res);
    const now = ctx.clock();
    const pending = await ctx.payments.pendingReviews(institution.id);
    const [studentOf, grants] = await Promise.all([
      studentsFor(pending),
      ctx.store.find('grants', { id: { $in: [...new Set(pending.map((t) => t.grantId))] } }),
    ]);
    const grantById = new Map(grants.map((g) => [g.id, g]));
    res.json({
      reviews: pending.map((t) => ({
        ...transactionView(t, 'institution', studentOf(t.studentId)),
        grant: grantView(grantById.get(t.grantId), institution, now),
      })),
    });
  });

  router.get('/transactions', async (_req, res) => {
    const institution = await institutionOf(res);
    const transactions = await ctx.payments.listForInstitution(institution.id);
    const studentOf = await studentsFor(transactions);
    res.json({ transactions: transactions.map((t) => transactionView(t, 'institution', studentOf(t.studentId))) });
  });

  router.post('/transactions/:txnRef/review', async (req, res) => {
    const user = currentUser(res);
    const body = parse(reviewSchema, req.body);
    const txn = await ctx.payments.review(user, parse(idParam, req.params.txnRef), body);
    res.json({ transaction: transactionView(txn, 'institution', await ctx.store.get('students', txn.studentId)) });
  });

  // Registrar console: the institution acting as credential issuer.
  router.get('/credentials', async (_req, res) => {
    const institution = await institutionOf(res);
    const credentials = await ctx.store.find('issuedCredentials', { institutionId: institution.id }, { sort: { issuedAt: -1 } });
    const studentOf = await studentsFor(credentials);
    res.json({
      credentials: credentials.map((c) => {
        const s = studentOf(c.studentId);
        return { ...c, studentName: s ? `${s.givenName} ${s.familyName}` : c.studentId };
      }),
    });
  });

  router.post('/credentials', async (req, res) => {
    const institution = await institutionOf(res);
    const { studentId } = parse(issueSchema, req.body);
    const student = await ctx.store.get('students', studentId);
    if (!student || student.institutionId !== institution.id) throw notFound('Student not found');
    const { record, verifiableCredential } = await ctx.issuer.issueEligibilityCredential(studentId, await ctx.wallet.holder(studentId));
    await ctx.wallet.receive(studentId, record.id, verifiableCredential);
    res.status(201).json({ credential: record });
  });

  router.post('/credentials/:credentialId/revoke', async (req, res) => {
    const institution = await institutionOf(res);
    const credentialId = parse(idParam, req.params.credentialId);
    const existing = await ctx.store.get('issuedCredentials', credentialId);
    if (!existing || existing.institutionId !== institution.id) throw notFound('Credential not found');
    const { reason } = parse(revokeSchema, req.body);
    res.json({ credential: existing.status === 'REVOKED' ? existing : await ctx.issuer.revoke(credentialId, reason) });
  });

  async function grantResponse(grant) {
    const [institution, student] = await Promise.all([
      ctx.grants.institution(grant.institutionId),
      ctx.store.get('students', grant.studentId),
    ]);
    return grantView(grant, institution, ctx.clock(), student);
  }

  return router;
}
