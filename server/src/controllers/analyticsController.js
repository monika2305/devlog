const { Issue, PRIORITIES, LABELS } = require('../models/Issue');
const asyncHandler = require('../utils/asyncHandler');

const WEEKS = 8;
const DAY = 24 * 36e5;

/** Monday 00:00 UTC of the week containing `date`. */
function weekStart(date) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = (d.getUTCDay() + 6) % 7; // Monday = 0
  return new Date(d.getTime() - day * DAY);
}

/**
 * GET /api/projects/:id/analytics
 * Weekly reported vs resolved trend (last 8 weeks), resolution time by
 * priority, label breakdown and per-member contribution.
 */
const projectAnalytics = asyncHandler(async (req, res) => {
  const firstWeek = new Date(weekStart(new Date()).getTime() - (WEEKS - 1) * 7 * DAY);

  const [facets] = await Issue.aggregate([
    { $match: { project: req.project._id } },
    {
      $facet: {
        // Raw dates, grouped into weeks below in JavaScript (works on any MongoDB version).
        reported: [{ $match: { createdAt: { $gte: firstWeek } } }, { $project: { _id: 0, at: '$createdAt' } }],
        resolved: [{ $match: { resolvedAt: { $gte: firstWeek } } }, { $project: { _id: 0, at: '$resolvedAt' } }],
        resolveByPriority: [
          { $match: { resolvedAt: { $ne: null } } },
          { $group: { _id: '$priority', avgMs: { $avg: { $subtract: ['$resolvedAt', '$createdAt'] } }, count: { $sum: 1 } } },
        ],
        byLabel: [{ $unwind: '$labels' }, { $group: { _id: '$labels', count: { $sum: 1 } } }],
        reportedBy: [{ $group: { _id: '$createdBy', count: { $sum: 1 } } }],
        // Who moved issues to "resolved": read from the activity log.
        resolvedBy: [
          { $unwind: '$activity' },
          { $match: { 'activity.type': 'status', 'activity.to': 'resolved' } },
          { $group: { _id: '$activity.actor', count: { $sum: 1 } } },
        ],
        commentsBy: [{ $unwind: '$comments' }, { $group: { _id: '$comments.author', count: { $sum: 1 } } }],
      },
    },
  ]);

  // Fill every week, including empty ones, so the chart has no gaps.
  const toMap = (rows) => {
    const map = {};
    for (const { at } of rows) {
      const key = weekStart(new Date(at)).toISOString().slice(0, 10);
      map[key] = (map[key] || 0) + 1;
    }
    return map;
  };
  const reported = toMap(facets.reported);
  const resolved = toMap(facets.resolved);
  const weekly = Array.from({ length: WEEKS }, (_, i) => {
    const key = new Date(firstWeek.getTime() + i * 7 * DAY).toISOString().slice(0, 10);
    return { week: key, reported: reported[key] || 0, resolved: resolved[key] || 0 };
  });

  // Contribution per member, including members with no activity.
  await req.project.populate('members', 'name');
  const count = (rows) => Object.fromEntries(rows.map((r) => [String(r._id), r.count]));
  const rep = count(facets.reportedBy);
  const res_ = count(facets.resolvedBy);
  const com = count(facets.commentsBy);
  const contributors = req.project.members
    .map((m) => ({
      userId: m._id,
      name: m.name,
      reported: rep[String(m._id)] || 0,
      resolved: res_[String(m._id)] || 0,
      comments: com[String(m._id)] || 0,
    }))
    .sort((a, b) => b.resolved + b.reported + b.comments - (a.resolved + a.reported + a.comments));

  const labelCounts = count(facets.byLabel);
  const resolveMap = Object.fromEntries(facets.resolveByPriority.map((r) => [r._id, r]));

  res.json({
    weekly,
    resolveByPriority: PRIORITIES.map((p) => ({
      priority: p,
      avgHours: resolveMap[p] ? Number((resolveMap[p].avgMs / 36e5).toFixed(1)) : null,
      count: resolveMap[p] ? resolveMap[p].count : 0,
    })),
    byLabel: LABELS.map((l) => ({ label: l, count: labelCounts[l] || 0 })),
    contributors,
  });
});

module.exports = { projectAnalytics, weekStart };
