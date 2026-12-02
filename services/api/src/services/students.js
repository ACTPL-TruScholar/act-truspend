import { z } from 'zod';
import { badRequest, conflict } from '../lib/errors.js';
import { newId } from '../lib/ids.js';
import { CASE_INSENSITIVE } from '../store/store.js';
import { idParam, text } from '../routes/middleware.js';

/** Kinds of scholarship a student can hold. The identity credential carries the chosen one. */
export const SCHOLARSHIP_CATEGORIES = ['General', 'Merit', 'Merit-cum-means', 'Need-based', 'Research fellowship'];

export const createStudentSchema = z.strictObject({
  studentId: idParam,
  givenName: text(1, 80),
  familyName: text(1, 80),
  email: z.email().trim().max(254).transform((s) => s.toLowerCase()),
  dateOfBirth: z.iso.date(),
  phone: z.string().trim().regex(/^[+0-9 ()-]{7,25}$/).optional(),
  programme: text(2, 120),
  department: text(1, 120).optional(),
  yearOfStudy: z.number().int().min(1).max(10),
  enrolmentFrom: z.iso.date(),
  enrolmentUntil: z.iso.date(),
  enrolmentStatus: z.enum(['ACTIVE', 'SUSPENDED', 'GRADUATED']),
  learningGrantEligible: z.boolean(),
  scholarshipCategory: z.enum(SCHOLARSHIP_CATEGORIES),
  username: z.string().trim().min(3).max(64).regex(/^[A-Za-z0-9_.-]+$/),
  password: z.string().min(8).max(128),
}).superRefine((value, ctx) => {
  if (value.enrolmentFrom >= value.enrolmentUntil) ctx.addIssue({ code: 'custom', path: ['enrolmentUntil'], message: 'Course end must be after course start' });
  if (value.dateOfBirth >= value.enrolmentFrom) ctx.addIssue({ code: 'custom', path: ['dateOfBirth'], message: 'Date of birth must be before enrolment starts' });
});

export class StudentService {
  constructor(deps) { this.d = deps; }

  async create(actor, input) {
    return this.d.mutex.run('student-registration', async () => {
      const today = this.d.clock().toISOString().slice(0, 10);
      if (input.dateOfBirth >= today) throw badRequest('Date of birth must be in the past');
      if (input.enrolmentUntil < today) throw badRequest('Course end must be today or later to issue an identity credential');
      if (await this.d.store.get('students', input.studentId)) throw conflict('This student ID is already registered');
      if (await this.d.store.findOne('users', { username: input.username }, { collation: CASE_INSENSITIVE })) throw conflict('This login username is already taken');
      if (await this.d.store.findOne('students', { institutionId: actor.institutionId, email: input.email })) throw conflict('This email is already registered at your institution');
      const { studentId, username, password, ...details } = input;
      const userId = newId('USR');
      const created = [];
      let credentialId;
      try {
        const student = await this.d.store.insert('students', { id: studentId, institutionId: actor.institutionId, ...details });
        created.push(['students', studentId]);
        await this.d.store.insert('users', {
          id: userId, username, passwordHash: this.d.auth.hashPassword(password),
          displayName: `${details.givenName} ${details.familyName}`, role: 'student', institutionId: actor.institutionId, studentId,
        });
        created.push(['users', userId]);
        const existingWallet = await this.d.store.findOne('wallets', { studentId });
        const holder = await this.d.wallet.holder(studentId);
        const wallet = await this.d.store.findOne('wallets', { studentId });
        if (!existingWallet) created.push(['wallets', wallet.id]);
        const { record, verifiableCredential } = await this.d.issuer.issueEligibilityCredential(studentId, holder);
        credentialId = record.id;
        created.push(['issuedCredentials', record.id]);
        await this.d.wallet.receive(studentId, record.id, verifiableCredential);
        return { student, credential: record, login: { username } };
      } catch (err) {
        // Standalone MongoDB has no multi-document transactions. Compensate only writes belonging
        // to this registration, so a failed signature/delivery cannot leave an unusable account.
        if (credentialId) await this.d.issuer.revoke(credentialId, 'Student registration did not complete');
        for (const [collection, id] of created.reverse()) await this.d.store.remove(collection, id);
        if (err?.code === 11000) throw conflict('The student ID or username is already registered');
        throw err;
      }
    });
  }
}
