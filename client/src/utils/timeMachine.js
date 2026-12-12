/*
 * Time Machine: rebuilds what an issue looked like after every event in its
 * activity log (an event-sourcing idea).
 *
 * Each activity entry records a change as { type, from, to }. We start from
 * the issue as it is now and walk the log backwards, undoing one change at a
 * time, which gives the exact state after every event without storing any
 * snapshots.
 */

function snapshotOf(issue) {
  return {
    status: issue.status,
    priority: issue.priority,
    assignee: issue.assignee ? issue.assignee.name : null,
    dueDate: issue.dueDate ? new Date(issue.dueDate).toISOString().slice(0, 10) : null,
    labels: [...(issue.labels || [])].sort(),
    duplicateOf: issue.duplicateOf ? issue.duplicateOf.title : null,
    resolution: issue.resolution || null,
    comments: (issue.comments || []).length,
  };
}

/** Returns the state as it was *before* `event` was applied to `state`. */
function undo(state, event) {
  const prev = { ...state, labels: [...state.labels] };
  switch (event.type) {
    case 'status':
      prev.status = event.from;
      // Resolution only exists while resolved/closed; before reaching them there was none.
      if (event.to === 'resolved') prev.resolution = null;
      break;
    case 'priority':
      prev.priority = event.from;
      break;
    case 'assignee':
      prev.assignee = event.from || null;
      break;
    case 'due':
      prev.dueDate = event.from || null;
      break;
    case 'labels':
      prev.labels = event.from ? event.from.split(', ').sort() : [];
      break;
    case 'duplicate':
      prev.duplicateOf = event.from || null;
      break;
    case 'comment':
      prev.comments = Math.max(0, prev.comments - 1);
      break;
    default:
      break;
  }
  return prev;
}

/** Which fields differ between two snapshots. */
function changedFields(before, after) {
  if (!before) return [];
  return Object.keys(after).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
}

/**
 * Builds the timeline: one frame per activity entry, oldest first.
 * frame = { event, at, state, changed: [field names] }
 */
export function buildTimeline(issue) {
  const events = [...(issue.activity || [])].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  if (events.length === 0) return [];

  const states = new Array(events.length);
  states[events.length - 1] = snapshotOf(issue);
  for (let i = events.length - 1; i > 0; i -= 1) states[i - 1] = undo(states[i], events[i]);

  return events.map((event, i) => ({
    event,
    at: event.createdAt,
    state: states[i],
    changed: i === 0 ? [] : changedFields(states[i - 1], states[i]),
  }));
}

/**
 * How long the issue spent in each status, from creation until now, using
 * the status events. Returns [{ status, ms, from, to }] in order.
 */
export function statusDurations(frames, now = Date.now()) {
  if (frames.length === 0) return [];
  const spans = [];
  let current = frames[0].state.status;
  let since = new Date(frames[0].at).getTime();
  for (const f of frames) {
    if (f.event.type === 'status') {
      const t = new Date(f.at).getTime();
      spans.push({ status: current, ms: t - since, from: since, to: t });
      current = f.event.to;
      since = t;
    }
  }
  spans.push({ status: current, ms: now - since, from: since, to: now, ongoing: true });
  return spans.filter((s) => s.ms > 0 || s.ongoing);
}

/** "2d 4h", "3h 10m", "45m" */
export function formatDuration(ms) {
  const minutes = Math.max(0, Math.round(ms / 60000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days) return `${days}d ${hours}h`;
  if (hours) return `${hours}h ${mins}m`;
  return `${mins}m`;
}
