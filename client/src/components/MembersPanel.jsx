import { useState } from 'react';
import { projectApi } from '../api';
import { getErrorMessage, getFieldErrors } from '../utils/errors';
import { validateEmail } from '../utils/validate';
import { Avatar } from './ui';

/** Lists members. The owner can add members by email and remove them. */
export default function MembersPanel({ project, onChange }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const ownerId = project.owner?._id || project.owner;

  const add = async (e) => {
    e.preventDefault();
    const invalid = validateEmail(email);
    if (invalid) return setError(invalid);
    setBusy(true);
    setError('');
    try {
      onChange(await projectApi.addMember(project._id, email.trim()));
      setEmail('');
    } catch (err) {
      setError(getFieldErrors(err).email || getErrorMessage(err));
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  const remove = async (member) => {
    if (!window.confirm(`Remove ${member.name} from this project? Their unfinished issues will be unassigned.`)) return;
    try {
      onChange(await projectApi.removeMember(project._id, member._id));
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <section className="card">
      <h2>Team ({project.members.length})</h2>
      <ul className="member-list">
        {project.members.map((m) => (
          <li key={m._id}>
            <Avatar name={m.name} />
            <div>
              <strong>{m.name}</strong>
              <span className="muted small">{m.email}</span>
            </div>
            {String(m._id) === String(ownerId) ? (
              <span className="badge">Owner</span>
            ) : (
              project.isOwner && (
                <button type="button" className="btn btn-ghost btn-small" onClick={() => remove(m)}>
                  Remove
                </button>
              )
            )}
          </li>
        ))}
      </ul>

      {project.isOwner && (
        <form className="inline-form" onSubmit={add} noValidate>
          <input
            type="email"
            aria-label="Teammate email"
            placeholder="teammate@email.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError('');
            }}
          />
          <button type="submit" className="btn btn-primary btn-small" disabled={busy}>
            {busy ? 'Adding…' : 'Add member'}
          </button>
        </form>
      )}
      {error && <p className="field-error">{error}</p>}
      {project.isOwner && <p className="muted small">Teammates need a DevLog account before you can add them.</p>}
    </section>
  );
}
