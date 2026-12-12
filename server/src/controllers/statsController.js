const { Issue, PRIORITIES } = require('../models/Issue');
const { STATUSES } = require('../utils/statusFlow');
const asyncHandler = require('../utils/asyncHandler');

const ACTIVE = ['open', 'in-progress'];
const DONE = ['resolved', 'closed'];
const STALE_DAYS = 3;

/** Turns [{ _id: 'open', count: 3 }] into { open: 3, 'in-progress': 0, ... }. */
function withZeros(keys, rows) {
  const result = Object.fromEntries(keys.map((k) => [k, 0]));
  for (const row of rows) if (row._id in result) result[row._id] = row.count;
  return result;
}

// Plain $lookup (works on MongoDB 4.x+). Every stage that uses it projects
// only the user's name, so password hashes never leave the database.
const userLookup = (localField, as) => ({
  $lookup: { from: 'users', localField, foreignField: '_id', as },
});

/**
 * GET /api/projects/:id/stats
 * One aggregation with $facet computes every dashboard number in a single
 * round trip to the database.
 */
const projectStats = asyncHandler(async (req, res) => {
  const now = new Date();
  const staleBefore = new Date(now.getTime() - STALE_DAYS * 24 * 36e5);

  const [facets] = await Issue.aggregate([
    { $match: { project: req.project._id } },
    {
      $facet: {
        total: [{ $count: 'count' }],
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        byPriority: [
          { $match: { status: { $in: ACTIVE } } },
          { $group: { _id: '$priority', count: { $sum: 1 } } },
        ],
        unassigned: [{ $match: { status: { $in: ACTIVE }, assignee: null } }, { $count: 'count' }],
        overdue: [{ $match: { status: { $in: ACTIVE }, dueDate: { $ne: null, $lt: now } } }, { $count: 'count' }],
        openByAssignee: [
          { $match: { status: { $in: ACTIVE } } },
          { $group: { _id: '$assignee', count: { $sum: 1 } } },
          userLookup('_id', 'user'),
          { $project: { count: 1, name: { $ifNull: [{ $arrayElemAt: ['$user.name', 0] }, 'Unassigned'] } } },
          { $sort: { count: -1 } },
        ],
        resolveTime: [
          { $match: { resolvedAt: { $ne: null } } },
          { $group: { _id: null, avgMs: { $avg: { $subtract: ['$resolvedAt', '$createdAt'] } }, count: { $sum: 1 } } },
        ],
        // Issues that need someone's attention: overdue, urgent but unowned, or untouched for days.
        attention: [
          {
            $match: {
              status: { $in: ACTIVE },
              $or: [
                { dueDate: { $ne: null, $lt: now } },
                { priority: { $in: ['critical', 'high'] }, assignee: null },
                { priority: 'critical', status: 'open' },
                { updatedAt: { $lt: staleBefore } },
              ],
            },
          },
          { $addFields: { isOverdue: { $cond: [{ $and: [{ $ne: ['$dueDate', null] }, { $lt: ['$dueDate', now] }] }, 1, 0] } } },
          { $sort: { isOverdue: -1, priorityRank: -1, updatedAt: 1 } },
          { $limit: 6 },
          userLookup('assignee', 'assigneeDoc'),
          {
            $project: {
              title: 1,
              status: 1,
              priority: 1,
              updatedAt: 1,
              dueDate: 1,
              assignee: {
                $cond: [
                  { $gt: [{ $size: '$assigneeDoc' }, 0] },
                  { _id: { $arrayElemAt: ['$assigneeDoc._id', 0] }, name: { $arrayElemAt: ['$assigneeDoc.name', 0] } },
                  null,
                ],
              },
              reason: {
                $switch: {
                  branches: [
                    { case: { $eq: ['$isOverdue', 1] }, then: 'overdue' },
                    { case: { $and: [{ $in: ['$priority', ['critical', 'high']] }, { $eq: ['$assignee', null] }] }, then: 'unassigned' },
                    { case: { $lt: ['$updatedAt', staleBefore] }, then: 'stale' },
                  ],
                  default: 'critical',
                },
              },
            },
          },
        ],
        recentActivity: [
          { $unwind: '$activity' },
          { $sort: { 'activity.createdAt': -1 } },
          { $limit: 8 },
          userLookup('activity.actor', 'actorDoc'),
          {
            $project: {
              _id: '$activity._id',
              issueId: '$_id',
              issueTitle: '$title',
              type: '$activity.type',
              from: '$activity.from',
              to: '$activity.to',
              createdAt: '$activity.createdAt',
              actor: { $arrayElemAt: ['$actorDoc.name', 0] },
            },
          },
        ],
      },
    },
  ]);

  const total = facets.total[0] ? facets.total[0].count : 0;
  const byStatus = withZeros(STATUSES, facets.byStatus);
  const openByPriority = withZeros(PRIORITIES, facets.byPriority);
  const done = DONE.reduce((sum, s) => sum + byStatus[s], 0);
  const resolve = facets.resolveTime[0];

  res.json({
    total,
    byStatus,
    openByPriority,
    active: byStatus.open + byStatus['in-progress'],
    highPriorityOpen: openByPriority.critical + openByPriority.high,
    unassignedOpen: facets.unassigned[0] ? facets.unassigned[0].count : 0,
    overdueOpen: facets.overdue[0] ? facets.overdue[0].count : 0,
    completionRate: total ? Math.round((done / total) * 100) : 0,
    openByAssignee: facets.openByAssignee.map((r) => ({ userId: r._id, name: r.name, count: r.count })),
    avgResolveHours: resolve ? Number((resolve.avgMs / 36e5).toFixed(1)) : null,
    resolvedCount: resolve ? resolve.count : 0,
    attention: facets.attention,
    recentActivity: facets.recentActivity,
  });
});

module.exports = { projectStats };
