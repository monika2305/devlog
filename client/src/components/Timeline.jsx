import { LABEL_TEXT, PRIORITY_LABEL, RESOLUTION_LABEL, STATUS_LABEL } from '../utils/labels';
import { formatDate, formatDay, timeAgo } from '../utils/format';
import Icon from './Icon';

const ICON = { created: 'bug', status: 'circleDot', assignee: 'user', priority: 'flag', comment: 'message', due: 'calendar', labels: 'tag', duplicate: 'copy' };

function describe(entry, resolution) {
  switch (entry.type) {
    case 'created':
      return 'reported this issue';
    case 'status':
      return (
        <>
          moved this from <span className={`chip status-${entry.from}`}>{STATUS_LABEL[entry.from]}</span> to{' '}
          <span className={`chip status-${entry.to}`}>{STATUS_LABEL[entry.to]}</span>
          {entry.to === 'resolved' && resolution && <span className="muted"> as {RESOLUTION_LABEL[resolution]}</span>}
        </>
      );
    case 'priority':
      return (
        <>
          changed priority to <span className={`chip priority-${entry.to}`}>{PRIORITY_LABEL[entry.to]}</span>
        </>
      );
    case 'assignee':
      if (!entry.to) return <>unassigned <b>{entry.from}</b></>;
      if (!entry.from) return <>assigned this to <span className="chip chip-person">@{entry.to}</span></>;
      return (
        <>
          reassigned from <b>{entry.from}</b> to <span className="chip chip-person">@{entry.to}</span>
        </>
      );
    case 'comment':
      return 'left a comment';
    case 'due':
      if (!entry.to) return 'removed the due date';
      return <>set the due date to <b>{formatDay(entry.to)}</b></>;
    case 'duplicate':
      return entry.to ? <>marked this as a duplicate of <b>{entry.to}</b></> : 'removed the duplicate link';
    case 'labels':
      if (!entry.to) return 'removed all labels';
      return <>set labels to <b>{entry.to.split(', ').map((l) => LABEL_TEXT[l] || l).join(', ')}</b></>;
    default:
      return entry.type;
  }
}

/** The issue's history, newest first, on a connected vertical line. */
export default function Timeline({ activity, resolution }) {
  const entries = [...activity].reverse();
  return (
    <section className="card">
      <h2>Activity</h2>
      <ol className="timeline">
        {entries.map((entry) => (
          <li key={entry._id} className={`tl-${entry.type}`}>
            <span className="tl-icon">
              <Icon name={ICON[entry.type] || 'activity'} size={14} />
            </span>
            <div className="tl-body">
              <strong>{entry.actor?.name || 'Someone'}</strong> {describe(entry, resolution)}
              <span className="muted small tl-time" title={formatDate(entry.createdAt)}>
                {' '}
                {timeAgo(entry.createdAt)}
              </span>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
