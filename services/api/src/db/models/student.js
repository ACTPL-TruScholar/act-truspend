import { Schema } from 'mongoose';
import { calendarDate, modelOptions, recordId, requiredString, revision } from './common.js';

/**
 * Registrar record of a student. Personal data lives only here (off-chain); DRUNIX sees a keyed
 * pseudonym, and verifiers see only the claims the student chooses to disclose.
 */
export const studentSchema = new Schema(
  {
    id: recordId,
    _rev: revision,
    institutionId: requiredString,
    givenName: requiredString,
    familyName: requiredString,
    email: { ...requiredString, lowercase: true, match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, '{PATH} must be an email address'] },
    dateOfBirth: calendarDate,
    programme: requiredString,
    department: String,
    phone: String,
    enrolmentFrom: { ...calendarDate, required: false },
    enrolmentUntil: { ...calendarDate, required: false },
    yearOfStudy: { type: Number, required: true, min: 1, max: 10 },
    enrolmentStatus: { type: String, required: true, enum: ['ACTIVE', 'SUSPENDED', 'GRADUATED'] },
    /** Set by the registrar; the grant's eligibility credential carries it. */
    learningGrantEligible: { type: Boolean, required: true },
    cgpa: { type: Number, required: true, min: 0, max: 10 },
    scholarshipCategory: requiredString,
  },
  { ...modelOptions, collection: 'students' },
);

studentSchema.index({ institutionId: 1 });
