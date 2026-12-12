import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import { Person, StatusBadge } from './ui';

/** Collapsible, non-blocking "Possible duplicates" panel (inspired by Linear). */
export default function DuplicateWarning({ matches }) {
  const [open, setOpen] = useState(true);
  if (!matches || matches.length === 0) return null;

  return (
    <div className="duplicates" role="status">
      <button type="button" className="duplicates-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Icon name="chevronDown" size={16} className={open ? '' : 'rotate-90'} />
        <Icon name="copy" size={16} />
        <strong>Possible duplicate{matches.length === 1 ? '' : 's'}</strong>
        <span className="pill pill-amber">{matches.length}</span>
      </button>
      {open && (
        <>
          <ul className="duplicates-list">
            {matches.map((m) => (
              <li key={m._id}>
                <span className="match-score" title="How similar the titles are">
                  {Math.round(m.score * 100)}%
                </span>
                <Link to={`/issues/${m._id}`} target="_blank" rel="noreferrer" className="match-title">
                  {m.title}
                </Link>
                <StatusBadge status={m.status} />
                <Person user={m.assignee} size={20} />
              </li>
            ))}
          </ul>
          <p className="duplicates-foot">
            <Icon name="sparkles" size={13} /> Check these first. If yours is a different bug, you can still create it.
          </p>
        </>
      )}
    </div>
  );
}
