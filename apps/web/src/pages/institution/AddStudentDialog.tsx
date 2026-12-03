import { type FormEvent, useState } from 'react';
import { api } from '../../api';
import { ErrorNote, Field, Modal, PasswordInput } from '../../components/ui';

/** Must match SCHOLARSHIP_CATEGORIES in services/api/src/services/students.js. */
const SCHOLARSHIP_CATEGORIES = ['General', 'Merit', 'Merit-cum-means', 'Need-based', 'Research fellowship'];

export interface StudentCreated {
  student: { id: string; givenName: string; familyName: string };
  credential: { id: string; format: string };
  login: { username: string };
}

export function AddStudentDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (result: StudentCreated) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const value = (name: string) => String(fields.get(name) ?? '').trim();
    setBusy(true);
    setError(null);
    try {
      const result = await api.post<StudentCreated>('/institution/students', {
        studentId: value('studentId'), givenName: value('givenName'), familyName: value('familyName'),
        email: value('email'), dateOfBirth: value('dateOfBirth'),
        ...(value('phone') ? { phone: value('phone') } : {}),
        ...(value('department') ? { department: value('department') } : {}),
        programme: value('programme'), yearOfStudy: Number(value('yearOfStudy')),
        enrolmentFrom: value('enrolmentFrom'), enrolmentUntil: value('enrolmentUntil'),
        enrolmentStatus: value('enrolmentStatus'), learningGrantEligible: fields.get('learningGrantEligible') === 'on',
        scholarshipCategory: value('scholarshipCategory'),
        username: value('username'), password: String(fields.get('password') ?? ''),
      });
      onCreated(result);
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title="Add student & issue identity VC" onClose={() => !busy && onClose()} wide className="student-modal" footer={<>
      <button className="btn" disabled={busy} onClick={onClose}>Cancel</button>
      <button className="btn primary" disabled={busy} type="submit" form="add-student-form">{busy ? 'Registering & signing…' : 'Add student & issue VC'}</button>
    </>}>
      <form id="add-student-form" onSubmit={submit} className="stack">
        <p>The student gets a login account and a signed identity credential in their wallet, even before a grant is created.</p>
        <ErrorNote error={error} />
        <fieldset disabled={busy} className="student-fields">
          <legend>Identity & contact</legend>
          <div className="form-grid">
            <Field label="Student / roll ID"><input className="input" name="studentId" placeholder="STU-1004" required minLength={3} maxLength={64} pattern="[A-Za-z0-9_-]+" /></Field>
            <Field label="Date of birth"><input className="input" name="dateOfBirth" type="date" required max={today} /></Field>
            <Field label="Given name"><input className="input" name="givenName" autoComplete="given-name" required maxLength={80} /></Field>
            <Field label="Family name"><input className="input" name="familyName" autoComplete="family-name" required maxLength={80} /></Field>
            <Field label="Email"><input className="input" name="email" type="email" autoComplete="email" required maxLength={254} /></Field>
            <Field label="Phone (optional)"><input className="input" name="phone" type="tel" autoComplete="tel" maxLength={25} /></Field>
          </div>
        </fieldset>
        <fieldset disabled={busy} className="student-fields">
          <legend>Course & enrolment</legend>
          <div className="form-grid">
            <Field label="Course / programme"><input className="input" name="programme" placeholder="B.Tech Computer Science" required minLength={2} maxLength={120} /></Field>
            <Field label="Department (optional)"><input className="input" name="department" placeholder="Computer Science & Engineering" maxLength={120} /></Field>
            <Field label="Enrolment starts"><input className="input" name="enrolmentFrom" type="date" required /></Field>
            <Field label="Enrolment ends"><input className="input" name="enrolmentUntil" type="date" required min={today} /></Field>
            <Field label="Year of study"><input className="input" name="yearOfStudy" type="number" min={1} max={10} step={1} defaultValue={1} required /></Field>
            <Field label="Enrolment status"><select className="input" name="enrolmentStatus" defaultValue="ACTIVE"><option value="ACTIVE">Active</option><option value="SUSPENDED">Suspended</option><option value="GRADUATED">Graduated</option></select></Field>
            <Field label="Scholarship category" hint="The kind of scholarship the student holds.">
              <select className="input" name="scholarshipCategory" defaultValue="General" required>
                {SCHOLARSHIP_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
          </div>
          <label className="check"><input name="learningGrantEligible" type="checkbox" defaultChecked /><span>Eligible for learning grants</span></label>
        </fieldset>
        <fieldset disabled={busy} className="student-fields">
          <legend>Student login</legend>
          <div className="form-grid">
            <Field label="Username" hint="3–64 letters, digits, dots, underscores or hyphens."><input className="input" name="username" autoComplete="off" required minLength={3} maxLength={64} pattern="[A-Za-z0-9_.-]+" /></Field>
            <Field label="Password" hint="Share these login details directly with the student."><PasswordInput name="password" autoComplete="new-password" required minLength={8} maxLength={128} /></Field>
          </div>
        </fieldset>
        <div className="callout info">The institution signs the VC using BBS (bbs-2023). The student can share selected attributes when proving grant eligibility. Revocation is available from this page.</div>
      </form>
    </Modal>
  );
}
