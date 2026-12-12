const { Notification } = require('../models/Notification');

/**
 * Creates one notification per recipient, skipping the person who did the
 * action (you are never notified about your own changes) and duplicates.
 * Failures are logged, never thrown: a notification problem must not make
 * the user's actual change fail.
 */
async function notify({ recipients, actor, type, issue, detail = '' }) {
  const actorId = String(actor);
  const unique = [...new Set(recipients.filter(Boolean).map(String))].filter((id) => id !== actorId);
  if (unique.length === 0) return;

  try {
    await Notification.insertMany(
      unique.map((user) => ({
        user,
        actor,
        type,
        project: issue.project,
        issue: issue._id,
        issueTitle: issue.title,
        detail,
      }))
    );
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') console.error('[notify] failed:', err.message);
  }
}

module.exports = notify;
