const { Issue, PRIORITIES } = require('../models/Issue');
const { STATUSES } = require('../utils/statusFlow');
const asyncHandler = require('../utils/asyncHandler');

const ACTIVE = ['open', 'in-progress'];

/** Turns [{ _id: 'open', count: 3 }] into { open: 3, 'in-progress': 0, ... }. */
function withZeros(keys, rows) {
  const result = Object.fromEntries(keys.map((k) => [k, 0]));
  for (const row of rows) if (row._id in result) result[row._id] = row.count;
  return result;
}

/**
 * GET /api/projects/:id/stats
 * One aggregation with $facet computes every dashboard number in a single
 * round trip to the database.
 */
const projectStats = asyncHandler(async (req, res) => {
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
        openByAssignee: [
          { $match: { status: { $in: ACTIVE } } },
          { $group: { _id: '$assignee', count: { $sum: 1 } } },
          { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
          { $project: { count: 1, name: { $ifNull: [{ $arrayElemAt: ['$user.name', 0] }, 'Unassigned'] } } },
          { $sort: { count: -1 } },
        ],
        resolveTime: [
          { $match: { resolvedAt: { $ne: null } } },
          { $group: { _id: null, avgMs: { $avg: { $subtract: ['$resolvedAt', '$createdAt'] } }, count: { $sum: 1 } } },
        ],
      },
    },
  ]);

  const resolve = facets.resolveTime[0];
  res.json({
    total: facets.total[0] ? facets.total[0].count : 0,
    byStatus: withZeros(STATUSES, facets.byStatus),
    openByPriority: withZeros(PRIORITIES, facets.byPriority),
    openByAssignee: facets.openByAssignee.map((r) => ({ userId: r._id, name: r.name, count: r.count })),
    avgResolveHours: resolve ? Number((resolve.avgMs / 36e5).toFixed(1)) : null,
    resolvedCount: resolve ? resolve.count : 0,
  });
});

module.exports = { projectStats };
