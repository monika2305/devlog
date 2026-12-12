const { Issue } = require('../models/Issue');
const asyncHandler = require('../utils/asyncHandler');

const ACTIVE = ['open', 'in-progress'];
const WEIGHT = { critical: 3, high: 2, medium: 1, low: 0.5 };
const DAY = 24 * 36e5;

/** Light / Balanced / Overloaded from a weighted count of unfinished issues. */
function loadLevel(score) {
  if (score < 3) return 'light';
  if (score < 7) return 'balanced';
  return 'overloaded';
}

/**
 * GET /api/projects/:id/pulse - Team Pulse.
 * For each member: unfinished, in-progress, overdue and urgent work, what they
 * resolved this week and overall, average time to resolve, activity in the
 * last 7 days, and a load level. Also suggests the best person for new work.
 *
 * Computed in JavaScript from one query: small teams have hundreds of issues
 * at most, and the logic stays easy to read and test.
 */
const teamPulse = asyncHandler(async (req, res) => {
  await req.project.populate('members', 'name email');
  const now = Date.now();
  const weekAgo = new Date(now - 7 * DAY);

  const issues = await Issue.find({ project: req.project._id })
    .select('title status priority priorityRank assignee dueDate resolvedAt createdAt activity.actor activity.createdAt')
    .sort({ priorityRank: -1, createdAt: 1 })
    .limit(2000)
    .lean();

  const members = req.project.members.map((m) => {
    const id = String(m._id);
    const mine = issues.filter((i) => i.assignee && String(i.assignee) === id);
    const open = mine.filter((i) => ACTIVE.includes(i.status));
    const resolved = mine.filter((i) => i.resolvedAt);
    const resolvedThisWeek = resolved.filter((i) => new Date(i.resolvedAt) >= weekAgo);
    const overdue = open.filter((i) => i.dueDate && new Date(i.dueDate).getTime() < now);
    const urgent = open.filter((i) => i.priority === 'critical' || i.priority === 'high');
    const loadScore = open.reduce((sum, i) => sum + WEIGHT[i.priority], 0);
    const avgMs = resolved.length
      ? resolved.reduce((sum, i) => sum + (new Date(i.resolvedAt) - new Date(i.createdAt)), 0) / resolved.length
      : null;
    const actionsThisWeek = issues.reduce(
      (sum, i) => sum + i.activity.filter((a) => String(a.actor) === id && new Date(a.createdAt) >= weekAgo).length,
      0
    );

    return {
      userId: m._id,
      name: m.name,
      email: m.email,
      isOwner: req.project.isOwner(m._id),
      open: open.length,
      inProgress: open.filter((i) => i.status === 'in-progress').length,
      overdue: overdue.length,
      urgent: urgent.length,
      resolvedThisWeek: resolvedThisWeek.length,
      resolvedTotal: resolved.length,
      avgResolveHours: avgMs === null ? null : Number((avgMs / 36e5).toFixed(1)),
      actionsThisWeek,
      loadScore,
      load: loadLevel(loadScore),
      topIssues: open.slice(0, 3).map((i) => ({ _id: i._id, title: i.title, priority: i.priority, status: i.status, dueDate: i.dueDate })),
    };
  });

  members.sort((a, b) => b.loadScore - a.loadScore);

  // Best person for new work: lowest load, then fewest overdue, then fastest resolver.
  const ranked = [...members].sort(
    (a, b) => a.loadScore - b.loadScore || a.overdue - b.overdue || (a.avgResolveHours ?? Infinity) - (b.avgResolveHours ?? Infinity)
  );
  const suggestion = ranked[0]
    ? { userId: ranked[0].userId, name: ranked[0].name, reason: ranked[0].open === 0 ? 'has no unfinished issues' : `has the lightest load (${ranked[0].open} unfinished)` }
    : null;

  const unassigned = issues.filter((i) => !i.assignee && ACTIVE.includes(i.status)).length;
  res.json({
    members,
    suggestion,
    team: {
      open: issues.filter((i) => ACTIVE.includes(i.status)).length,
      unassigned,
      overloaded: members.filter((m) => m.load === 'overloaded').length,
      resolvedThisWeek: members.reduce((s, m) => s + m.resolvedThisWeek, 0),
    },
  });
});

module.exports = { teamPulse, loadLevel };
