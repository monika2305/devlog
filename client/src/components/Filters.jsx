import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL } from '../utils/labels';

export default function Filters({ values, members, onChange, onReset }) {
  const set = (field) => (e) => onChange({ [field]: e.target.value });
  const active = values.status || values.priority || values.assignee || values.search;

  return (
    <div className="filters">
      <input
        type="search"
        aria-label="Search issue titles"
        placeholder="Search titles…"
        value={values.search}
        onChange={set('search')}
      />
      <select aria-label="Filter by status" value={values.status} onChange={set('status')}>
        <option value="">All statuses</option>
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABEL[s]}
          </option>
        ))}
      </select>
      <select aria-label="Filter by priority" value={values.priority} onChange={set('priority')}>
        <option value="">All priorities</option>
        {PRIORITIES.map((p) => (
          <option key={p} value={p}>
            {PRIORITY_LABEL[p]}
          </option>
        ))}
      </select>
      <select aria-label="Filter by assignee" value={values.assignee} onChange={set('assignee')}>
        <option value="">Anyone</option>
        <option value="me">Assigned to me</option>
        <option value="unassigned">Unassigned</option>
        {members.map((m) => (
          <option key={m._id} value={m._id}>
            {m.name}
          </option>
        ))}
      </select>
      <select aria-label="Sort" value={values.sort} onChange={set('sort')}>
        <option value="newest">Newest first</option>
        <option value="oldest">Oldest first</option>
        <option value="priority">Highest priority</option>
        <option value="updated">Recently updated</option>
      </select>
      {active && (
        <button type="button" className="btn btn-ghost btn-small" onClick={onReset}>
          Clear filters
        </button>
      )}
    </div>
  );
}
