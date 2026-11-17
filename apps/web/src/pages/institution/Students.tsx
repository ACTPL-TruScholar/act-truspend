import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, useResource } from '../../api';
import { Badge, Card, ErrorNote, Field, Hash, Modal, Spinner } from '../../components/ui';
import { formatDate, formatDateTime } from '../../format';
import type { RosterStudent } from './Grants';
import { AddStudentDialog, type StudentCreated } from './AddStudentDialog';

interface IssuedCredential {
  id: string;
  studentId: string;
  studentName: string;
  credentialUrn: string;
  subjectDid: string;
  statusListIndex: number;
  issuedAt: string;
  validUntil: string;
  status: 'ACTIVE' | 'REVOKED';
  revokedAt?: string;
  revocationReason?: string;
  format?: string;
}

/** Registrar console: the institution as credential issuer, plus the student roster. */
export function Students() {
  const roster = useResource<{ students: RosterStudent[] }>('/institution/students');
  const credentials = useResource<{ credentials: IssuedCredential[] }>('/institution/credentials');
  const [revoking, setRevoking] = useState<IssuedCredential | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [issuing, setIssuing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [created, setCreated] = useState<StudentCreated | null>(null);

  const reload = () => {
    void roster.reload();
    void credentials.reload();
  };

  const issue = async (studentId: string) => {
    setIssuing(studentId);
    setError(null);
    try {
      await api.post('/institution/credentials', { studentId });
      reload();
    } catch (err) {
      setError(err as Error);
    } finally {
      setIssuing(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Students &amp; credentials</h1>
          <p>Registrar records and the eligibility credentials issued from them into students' wallets.</p>
        </div>
        <button className="btn primary" onClick={() => setAdding(true)}>Add student</button>
      </div>
      <ErrorNote error={error ?? roster.error ?? credentials.error} />
      {created && <div className="callout good" role="status">
        <strong>{created.student.givenName} {created.student.familyName} added.</strong> BBS identity VC <span className="mono">{created.credential.id}</span> is in their wallet.
        <div>Student login: <strong>{created.login.username}</strong> with the password you entered. The student can sign in now; a grant can be created later.</div>
      </div>}
      <div className="stack">
        <Card title="Students" className="flush">
          {!roster.data ? (
            <div className="empty"><Spinner /></div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Enrolment</th>
                    <th>Grant eligible</th>
                    <th>Credential</th>
                    <th>Grants</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {roster.data.students.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <div className="cell-primary">{s.name}</div>
                        <div className="cell-sub">
                          {s.id} · {s.programme}, year {s.yearOfStudy}
                        </div>
                        {s.email && <div className="cell-sub">{s.email}</div>}
                        {s.department && <div className="cell-sub">{s.department}</div>}
                        {s.dateOfBirth && <details className="small"><summary>Identity details</summary>
                          <div className="cell-sub">Date of birth: {formatDate(s.dateOfBirth)}{s.phone ? ` · ${s.phone}` : ''}</div>
                        </details>}
                      </td>
                      <td>{s.enrolmentStatus.toLowerCase()}
                        {s.enrolmentFrom && s.enrolmentUntil && <div className="cell-sub">{formatDate(s.enrolmentFrom)} – {formatDate(s.enrolmentUntil)}</div>}
                      </td>
                      <td>{s.learningGrantEligible ? <Badge tone="good" icon="✓">Yes</Badge> : <Badge tone="neutral" icon="✕">No</Badge>}</td>
                      <td>
                        {s.credential ? (
                          s.credential.status === 'ACTIVE' ? (
                            <Badge tone="good" icon="✓">Issued {formatDate(s.credential.issuedAt)}</Badge>
                          ) : (
                            <Badge tone="critical" icon="✕">Revoked</Badge>
                          )
                        ) : (
                          <span className="muted">None</span>
                        )}
                      </td>
                      <td>
                        {s.grants.length === 0 ? (
                          <span className="muted">—</span>
                        ) : (
                          s.grants.map((g) => (
                            <div key={g.id}>
                              <Link to={`/institution/grants/${g.id}`}>{g.programName}</Link> <span className="cell-sub">{g.status.toLowerCase().replace('_', ' ')}</span>
                            </div>
                          ))
                        )}
                      </td>
                      <td className="num">
                        <button className="btn small" disabled={issuing === s.id} onClick={() => issue(s.id)}>
                          {s.credential ? 'Re-issue credential' : 'Issue credential'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Issued credentials" subtitle="New identity credentials use BBS signatures (bbs-2023) for selective disclosure. Revocation updates the signed public status list." className="flush">
          {!credentials.data ? (
            <div className="empty"><Spinner /></div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Credential</th>
                    <th>Issued</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {credentials.data.credentials.map((c) => (
                    <tr key={c.id}>
                      <td>{c.studentName}</td>
                      <td>
                        <div className="mono small">{c.id}</div>
                        <div className="cell-sub">{c.format === 'bbs-2023' ? 'BBS · bbs-2023' : 'SD-JWT · legacy'} · expires {formatDate(c.validUntil)}</div>
                        <div className="cell-sub">
                          status index {c.statusListIndex} · subject <Hash value={c.subjectDid} length={16} />
                        </div>
                      </td>
                      <td>{formatDateTime(c.issuedAt)}</td>
                      <td>
                        {c.status === 'ACTIVE' ? (
                          <Badge tone="good" icon="✓">Active</Badge>
                        ) : (
                          <span title={c.revocationReason}>
                            <Badge tone="critical" icon="✕">Revoked {c.revokedAt ? formatDate(c.revokedAt) : ''}</Badge>
                          </span>
                        )}
                      </td>
                      <td className="num">
                        {c.status === 'ACTIVE' && (
                          <button className="btn small danger" onClick={() => setRevoking(c)}>
                            Revoke
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
      {revoking && <RevokeDialog credential={revoking} onClose={() => setRevoking(null)} onDone={reload} />}
      {adding && <AddStudentDialog onClose={() => setAdding(false)} onCreated={(result) => { setCreated(result); setAdding(false); reload(); }} />}
    </div>
  );
}

function RevokeDialog({ credential, onClose, onDone }: { credential: IssuedCredential; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('Enrolment suspended');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <Modal
      title={`Revoke ${credential.studentName}'s credential?`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn danger"
            disabled={busy || reason.trim().length < 3}
            onClick={async () => {
              setBusy(true);
              try {
                await api.post(`/institution/credentials/${credential.id}/revoke`, { reason: reason.trim() });
                onDone();
                onClose();
              } catch (err) {
                setError(err as Error);
              } finally {
                setBusy(false);
              }
            }}
          >
            Revoke credential
          </button>
        </>
      }
    >
      <div className="stack">
        <p>Every verifier checks the status list, so grant payments that rely on this credential will be declined from now on. This cannot be undone; issue a new credential if needed.</p>
        <Field label="Reason">
          <input className="input" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <ErrorNote error={error} />
      </div>
    </Modal>
  );
}
