import { LABELS, LABEL_TEXT, PRIORITIES, PRIORITY_LABEL } from '../utils/labels';
import Icon from './Icon';

/** Search box plus priority / assignee / label dropdowns and an overdue toggle. Status lives in the tabs. */
export default function Filters({ values, members, onChange, onReset }) {
  const set = (field) => (e) => onChange({ [field]: e.target.value });
  const active = values.priority || values.assignee || values.search || values.label || values.overdue;

  return (
    <div className="filters">
      <label className="search-box">
        <Icon name="search" size={16} />
        <input type="search" aria-label="Search issue titles" placeholder="Search issues…" value={values.search} onChange={set('search')} />
      </label>
      <div className="filter-group">
        <span className="filter-label"><Icon name="flag" size={14} /> Priority</span>
        <select aria-label="Filter by priority" value={values.priority} onChange={set('priority')}>
          <option value="">All</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
        </select>
      </div>
      <div className="filter-group">
        <span className="filter-label"><Icon name="user" size={14} /> Assignee</span>
        <select aria-label="Filter by assignee" value={values.assignee} onChange={set('assignee')}>
          <option value="">Anyone</option>
          <option value="me">Me</option>
          <option value="unassigned">Unassigned</option>
          {members.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
        </select>
      </div>
      <div className="filter-group">
        <span className="filter-label"><Icon name="tag" size={14} /> Label</span>
        <select aria-label="Filter by label" value={values.label} onChange={set('label')}>
          <option value="">Any</option>
          {LABELS.map((l) => <option key={l} value={l}>{LABEL_TEXT[l]}</option>)}
        </select>
      </div>
      <button
        type="button"
        className={`toggle-chip ${values.overdue ? 'on' : ''}`}
        aria-pressed={Boolean(values.overdue)}
        onClick={() => onChange({ overdue: values.overdue ? '' : 'true' })}
      >
        <Icon name="calendar" size={14} /> Overdue
      </button>
      {active && (
        <button type="button" className="link-btn" onClick={onReset}>
          Reset
        </button>
      )}
    </div>
  );
}
