/**
 * The issue status workflow. An issue can only move along these edges:
 *
 *   open -> in-progress -> resolved -> closed
 *   in-progress -> open           (unassign / put back)
 *   resolved    -> in-progress    (reopen: the fix did not work)
 *   closed      -> open           (reopen)
 */
const STATUSES = ['open', 'in-progress', 'resolved', 'closed'];

const TRANSITIONS = {
  open: ['in-progress'],
  'in-progress': ['resolved', 'open'],
  resolved: ['closed', 'in-progress'],
  closed: ['open'],
};

const RESOLUTIONS = ['fixed', 'cant-reproduce', 'duplicate', 'wont-fix'];

function allowedNextStatuses(from) {
  return TRANSITIONS[from] || [];
}

function canTransition(from, to) {
  return allowedNextStatuses(from).includes(to);
}

module.exports = { STATUSES, TRANSITIONS, RESOLUTIONS, allowedNextStatuses, canTransition };
