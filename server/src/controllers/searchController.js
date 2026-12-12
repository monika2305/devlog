const Project = require('../models/Project');
const { Issue } = require('../models/Issue');
const asyncHandler = require('../utils/asyncHandler');

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * GET /api/search?q=login - powers the Ctrl+K command palette.
 * Searches only projects the user belongs to, and issues inside them.
 */
const search = asyncHandler(async (req, res) => {
  const pattern = { $regex: escapeRegex(req.query.q), $options: 'i' };
  const myProjects = await Project.find({ members: req.user._id }).select('name').lean();
  const projectIds = myProjects.map((p) => p._id);
  const projectName = Object.fromEntries(myProjects.map((p) => [String(p._id), p.name]));

  const issues = await Issue.find({ project: { $in: projectIds }, title: pattern })
    .select('title status priority project')
    .sort({ updatedAt: -1 })
    .limit(8)
    .lean();

  res.json({
    projects: myProjects.filter((p) => new RegExp(escapeRegex(req.query.q), 'i').test(p.name)).slice(0, 5),
    issues: issues.map((i) => ({ ...i, projectName: projectName[String(i.project)] })),
  });
});

module.exports = { search };
