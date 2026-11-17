import { Schema } from 'mongoose';
import { CASE_INSENSITIVE, modelOptions, recordId, requiredString, revision } from './common.js';

export const USER_ROLES = ['student', 'institution_admin', 'auditor'];

/** A person who signs in: a student, an institution's grants office, or a sponsor's auditor. */
export const userSchema = new Schema(
  {
    id: recordId,
    _rev: revision,
    username: requiredString,
    displayName: requiredString,
    passwordHash: String,
    role: { type: String, required: true, enum: USER_ROLES },
    /** Students and institution admins belong to an institution. */
    institutionId: String,
    /** Set for students: their record in the students collection. */
    studentId: String,
    /** Set for auditors: the sponsoring organisation they audit for. */
    organisation: String,
  },
  { ...modelOptions, collection: 'users' },
);

userSchema.index({ username: 1 }, { unique: true, collation: CASE_INSENSITIVE });
userSchema.index({ studentId: 1 }, { sparse: true });
