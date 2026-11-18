import { type FormEvent, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, useResource } from '../../api';
import { RulesEditor } from '../../components/RulesEditor';
import { Card, Empty, ErrorNote, Field, GrantStatusBadge, Modal, Spinner } from '../../components/ui';
import { formatDate, formatInr, rupeesToPaise } from '../../format';
import type { Grant, SpendingRules } from '../../types';
import { useInstitution } from './InstitutionApp';

export interface RosterStudent {
  id: string;
  name: string;
  programme: string;
  yearOfStudy: number;
  enrolmentStatus: string;
  learningGrantEligible: boolean;
  email?: string;
  dateOfBirth?: string;
  phone?: string;
  department?: string;
  enrolmentFrom?: string;
  enrolmentUntil?: string;
  credential: { id: string; status: 'ACTIVE' | 'REVOKED'; issuedAt: string; format?: string } | null;
  grants: { id: string; programName: string; status: string }[];
}

export function Grants() {
  const { data, error, loading, reload } = useResource<{ grants: Grant[] }>('/institution/grants');
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const creating = params.get('new') === '1';

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Grants</h1>
          <p>Purpose-bound learning grants and their consent rules.</p>
        </div>
        <button className="btn primary" onClick={() => setParams({ new: '1' })}>
          New grant
        </button>
      </div>
      <ErrorNote error={error} />
      <Card className="flush">
        {!data ? (
          <div className="empty"><Spinner /></div>
        ) : data.grants.length === 0 ? (
          <Empty>No grants yet.</Empty>
        ) : (
          <div className={`table-wrap ${loading ? 'reloading' : ''}`}>
            <table className="table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Grant</th>
                  <th>Status</th>
                  <th className="num">Utilised</th>
                  <th className="num">Available</th>
                  <th>Valid until</th>
                  <th>Consent</th>
                </tr>
              </thead>
              <tbody>
                {data.grants.map((g) => (
                  <tr key={g.id} className="clickable" tabIndex={0} onClick={() => navigate(`/institution/grants/${g.id}`)} onKeyDown={(e) => e.key === 'Enter' && navigate(`/institution/grants/${g.id}`)}>
                    <td>
                      <div className="cell-primary">{g.student?.name}</div>
                      <div className="cell-sub">{g.student?.programme}</div>
                    </td>
                    <td>
                      <div className="cell-primary">{g.programName}</div>
                      <div className="cell-sub mono">{g.id}</div>
                    </td>
                    <td>
                      <GrantStatusBadge status={g.status} />
                    </td>
                    <td className="num">
                      {formatInr(g.utilisedPaise)}
                      <div className="cell-sub">of {formatInr(g.amountPaise)}</div>
                    </td>
                    <td className="num">{formatInr(g.availablePaise)}</td>
                    <td>{formatDate(g.validUntil)}</td>
                    <td>v{g.consentVersion}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {creating && (
        <CreateGrantDialog
          onClose={() => setParams({})}
          onCreated={(g) => {
            void reload();
            navigate(`/institution/grants/${g.id}`);
          }}
        />
      )}
    </div>
  );
}

function CreateGrantDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (g: Grant) => void }) {
  const { meta } = useInstitution();
  const roster = useResource<{ students: RosterStudent[] }>('/institution/students');
  const [studentId, setStudentId] = useState('');
  const [programName, setProgramName] = useState('Learning Grant 2026');
  const [amount, setAmount] = useState('10000');
  const [months, setMonths] = useState(6);
  const [rules, setRules] = useState<SpendingRules>(meta.defaultRules);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const students = roster.data?.students ?? [];
  const chosen = students.find((s) => s.id === studentId) ?? students[0];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!chosen) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.post<{ grant: Grant }>('/institution/grants', {
        studentId: chosen.id,
        programName: programName.trim(),
        amountPaise: rupeesToPaise(amount),
        validityMonths: months,
        rules,
      });
      onCreated(r.grant);
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Create a learning grant"
      onClose={onClose}
      wide
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" form="create-grant" type="submit" disabled={busy || !chosen}>
            {busy ? 'Creating…' : 'Create grant and record on DRUNIX'}
          </button>
        </>
      }
    >
      <form id="create-grant" className="stack" onSubmit={submit}>
        <div className="form-grid">
          <Field label="Beneficiary" hint={chosen ? `${chosen.programme} · registrar record: ${chosen.learningGrantEligible ? 'eligible' : 'not eligible'}` : undefined}>
            <select className="input" value={chosen?.id ?? ''} onChange={(e) => setStudentId(e.target.value)}>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.id})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Grant name">
            <input className="input" value={programName} onChange={(e) => setProgramName(e.target.value)} minLength={3} maxLength={80} required />
          </Field>
          <Field label="Amount">
            <div className="input-prefix">
              <span>₹</span>
              <input className="input" type="number" min={100} step="1" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
          </Field>
          <Field label="Valid for">
            <select className="input" value={months} onChange={(e) => setMonths(Number(e.target.value))}>
              {[1, 3, 6, 9, 12, 18, 24].map((m) => (
                <option key={m} value={m}>
                  {m} month{m === 1 ? '' : 's'}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <hr className="divider" />
        <h3>Consent rules</h3>
        <RulesEditor rules={rules} onChange={setRules} meta={meta} />
        <div className="callout info small">
          The student must verify eligibility with their credential (enrolment status active, learning grant eligible) and accept the consent notice before the grant can be used. Only a pseudonymous reference and the
          policy hash are written to DRUNIX.
        </div>
        <ErrorNote error={error} />
      </form>
    </Modal>
  );
}
