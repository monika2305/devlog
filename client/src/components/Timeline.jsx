import { RESOLUTION_LABEL, STATUS_LABEL, PRIORITY_LABEL } from '../utils/labels';
import { formatDate, timeAgo } from '../utils/format';

function describe(entry) {
  switch (entry.type) {
    case 'created':
      return 'reported this issue';
    case 'status':
      return (
        <>
          changed status from <b>{STATUS_LABEL[entry.from]}</b> to <b>{STATUS_LABEL[entry.to]}</b>
        </>
      );
    case 'priority':
      return (
        <>
          changed priority from <b>{PRIORITY_LABEL[entry.from]}</b> to <b>{PRIORITY_LABEL[entry.to]}</b>
        </>
      );
    case 'assignee':
      if (!entry.to) return <>unassigned <b>{entry.from}</b></>;
      if (!entry.from) return <>assigned this to <b>{entry.to}</b></>;
      return (
        <>
          reassigned from <b>{entry.from}</b> to <b>{entry.to}</b>
        </>
      );
    case 'comment':
      return 'commented';
    default:
      return entry.type;
  }
}

/** The issue's history, newest first. */
export default function Timeline({ activity, resolution }) {
  const entries = [...activity].reverse();
  return (
    <section className="card">
      <h2>Activity</h2>
      <ol className="timeline">
        {entries.map((entry) => (
          <li key={entry._id} className={`tl-${entry.type}`}>
            <span className="tl-dot" aria-hidden="true" />
            <div>
              <strong>{entry.actor?.name || 'Someone'}</strong> {describe(entry)}
              {entry.type === 'status' && entry.to === 'resolved' && resolution && (
                <span className="muted"> ({RESOLUTION_LABEL[resolution]})</span>
              )}
              <div className="muted small" title={formatDate(entry.createdAt)}>
                {timeAgo(entry.createdAt)}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
