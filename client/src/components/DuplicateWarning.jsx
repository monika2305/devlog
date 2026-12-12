import { Link } from 'react-router-dom';
import { StatusBadge } from './ui';

/** Non-blocking warning shown while the user types a new issue's title. */
export default function DuplicateWarning({ matches }) {
  if (!matches || matches.length === 0) return null;
  return (
    <div className="duplicate-warning" role="status">
      <strong>⚠ Possible duplicate detected</strong>
      <p>{matches.length === 1 ? 'A similar issue already exists' : 'Similar issues already exist'} in this project:</p>
      <ul>
        {matches.map((m) => (
          <li key={m._id}>
            <Link to={`/issues/${m._id}`} target="_blank" rel="noreferrer">
              {m.title}
            </Link>
            <StatusBadge status={m.status} />
            <span className="muted">{m.assignee ? `Assigned to ${m.assignee.name}` : 'Unassigned'}</span>
          </li>
        ))}
      </ul>
      <p className="muted small">If yours is a different bug, you can still create it.</p>
    </div>
  );
}
