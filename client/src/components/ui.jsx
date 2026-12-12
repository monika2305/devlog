import { colorFor } from '../utils/colors';
import { daysUntil, formatDay } from '../utils/format';
import { LABEL_TEXT, PRIORITY_LABEL, RESOLUTION_LABEL, STATUS_LABEL } from '../utils/labels';
import Icon from './Icon';

/* Small shared building blocks. */

export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="spinner" role="status" aria-live="polite">
      <span className="spinner-dot" />
      {label}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="banner banner-error" role="alert">
      <span className="banner-text">
        <Icon name="alert" size={16} /> {message}
      </span>
      {onRetry && (
        <button type="button" className="btn btn-small" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon = 'folder', title, children }) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon name={icon} size={26} />
      </span>
      <p className="empty-title">{title}</p>
      {children}
    </div>
  );
}

const STATUS_ICON = { open: 'circle', 'in-progress': 'circleDot', resolved: 'checkCircle', closed: 'check' };

export function StatusBadge({ status }) {
  return (
    <span className={`badge status-${status}`}>
      <Icon name={STATUS_ICON[status] || 'circle'} size={12} strokeWidth={2.5} />
      {STATUS_LABEL[status] || status}
    </span>
  );
}

const PRIORITY_BARS = { low: 1, medium: 2, high: 3, critical: 4 };

export function PriorityBadge({ priority }) {
  const level = PRIORITY_BARS[priority] || 0;
  return (
    <span className={`badge priority-${priority}`}>
      <span className="prio-bars" aria-hidden="true">
        {[1, 2, 3, 4].map((n) => (
          <i key={n} className={n <= level ? 'on' : ''} style={{ height: `${3 + n * 2}px` }} />
        ))}
      </span>
      {PRIORITY_LABEL[priority] || priority}
    </span>
  );
}

export function ResolutionBadge({ resolution }) {
  if (!resolution) return null;
  return <span className="badge resolution">{RESOLUTION_LABEL[resolution] || resolution}</span>;
}

/** A labelled form field with an optional leading icon and an inline error. */
export function Field({ label, error, hint, htmlFor, icon, trailing, children }) {
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      {label && <label htmlFor={htmlFor}>{label}</label>}
      <div className={`field-control ${icon ? 'with-icon' : ''} ${trailing ? 'with-trailing' : ''}`}>
        {icon && (
          <span className="field-icon">
            <Icon name={icon} size={16} />
          </span>
        )}
        {children}
        {trailing && <span className="field-trailing">{trailing}</span>}
      </div>
      {hint && !error && <small className="hint">{hint}</small>}
      {error && <small className="field-error">{error}</small>}
    </div>
  );
}

export function Avatar({ name, size = 30 }) {
  const initials = (name || '?')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <span
      className="avatar"
      title={name}
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.38, background: colorFor(name) }}
    >
      {initials}
    </span>
  );
}

/** Avatar + name, or a dashed "Unassigned" placeholder. */
export function Person({ user, size = 24 }) {
  if (!user) {
    return (
      <span className="person muted">
        <span className="avatar avatar-empty" style={{ width: size, height: size }}>
          <Icon name="user" size={size * 0.55} />
        </span>
        Unassigned
      </span>
    );
  }
  return (
    <span className="person">
      <Avatar name={user.name} size={size} />
      {user.name}
    </span>
  );
}

/** Coloured tag for a label such as Frontend or Security. */
export function LabelChip({ label, onRemove }) {
  return (
    <span className={`label-chip label-${label}`}>
      <span className="label-dot" />
      {LABEL_TEXT[label] || label}
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={`Remove ${LABEL_TEXT[label] || label}`}>
          <Icon name="x" size={11} />
        </button>
      )}
    </span>
  );
}

export function LabelList({ labels, max = 3 }) {
  if (!labels || labels.length === 0) return null;
  const shown = labels.slice(0, max);
  return (
    <span className="label-list">
      {shown.map((l) => <LabelChip key={l} label={l} />)}
      {labels.length > max && <span className="label-chip label-more">+{labels.length - max}</span>}
    </span>
  );
}

/**
 * Due date badge: red "Overdue 2d" for unfinished late issues, amber
 * "Due tomorrow" when close, grey otherwise. Finished issues are never overdue.
 */
export function DueBadge({ dueDate, status, compact = false }) {
  if (!dueDate) return compact ? null : <span className="muted small">No due date</span>;
  const days = daysUntil(dueDate);
  const done = status === 'resolved' || status === 'closed';
  let tone = 'due-normal';
  let text;
  if (!done && days < 0) {
    tone = 'due-overdue';
    text = `Overdue ${-days}d`;
  } else if (!done && days === 0) {
    tone = 'due-soon';
    text = 'Due today';
  } else if (!done && days === 1) {
    tone = 'due-soon';
    text = 'Due tomorrow';
  } else {
    text = formatDay(dueDate);
  }
  return (
    <span className={`due-badge ${tone}`} title={`Due ${formatDay(dueDate)}`}>
      <Icon name={tone === 'due-overdue' ? 'alert' : 'calendar'} size={12} />
      {text}
    </span>
  );
}
