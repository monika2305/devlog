const Project = require('../models/Project');
const User = require('../models/User');
const { Issue } = require('../models/Issue');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const USER_FIELDS = 'name email';
const ACTIVE_STATUSES = ['open', 'in-progress'];

function serialize(project, userId) {
  const json = project.toJSON();
  delete json.__v;
  json.isOwner = project.isOwner(userId);
  return json;
}

/** GET /api/projects - projects the current user belongs to. */
const listProjects = asyncHandler(async (req, res) => {
  const projects = await Project.find({ members: req.user._id })
    .populate('owner', USER_FIELDS)
    .sort({ updatedAt: -1 });

  // One aggregation for the open-issue count of every project.
  const counts = await Issue.aggregate([
    { $match: { project: { $in: projects.map((p) => p._id) }, status: { $in: ACTIVE_STATUSES } } },
    {
      $group: {
        _id: '$project',
        count: { $sum: 1 },
        critical: { $sum: { $cond: [{ $eq: ['$priority', 'critical'] }, 1, 0] } },
      },
    },
  ]);
  const countByProject = Object.fromEntries(counts.map((c) => [String(c._id), c]));

  res.json({
    projects: projects.map((p) => ({
      ...serialize(p, req.user._id),
      memberCount: p.members.length,
      openIssues: countByProject[String(p._id)]?.count || 0,
      criticalIssues: countByProject[String(p._id)]?.critical || 0,
    })),
  });
});

/** POST /api/projects - the creator becomes owner and first member. */
const createProject = asyncHandler(async (req, res) => {
  const { name, description = '' } = req.body;
  const project = await Project.create({
    name,
    description,
    owner: req.user._id,
    members: [req.user._id],
  });
  await project.populate('owner', USER_FIELDS);
  res.status(201).json({ project: serialize(project, req.user._id) });
});

/** GET /api/projects/:id */
const getProject = asyncHandler(async (req, res) => {
  await req.project.populate([
    { path: 'owner', select: USER_FIELDS },
    { path: 'members', select: USER_FIELDS },
  ]);
  res.json({ project: serialize(req.project, req.user._id) });
});

/** POST /api/projects/:id/members - owner adds a member by email. */
const addMember = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (!user) throw ApiError.notFound('No DevLog account uses that email. Ask them to register first.');
  if (req.project.isMember(user._id)) throw ApiError.conflict(`${user.name} is already a member`);

  req.project.members.push(user._id);
  await req.project.save();
  await req.project.populate([
    { path: 'owner', select: USER_FIELDS },
    { path: 'members', select: USER_FIELDS },
  ]);
  res.status(201).json({ project: serialize(req.project, req.user._id) });
});

/** DELETE /api/projects/:id/members/:userId - owner removes a member. */
const removeMember = asyncHandler(async (req, res) => {
  const { userId } = req.params;

  if (req.project.isOwner(userId)) throw ApiError.unprocessable('The project owner cannot be removed');
  if (!req.project.isMember(userId)) throw ApiError.notFound('That user is not a member of this project');

  req.project.members = req.project.members.filter((m) => String(m) !== String(userId));
  await req.project.save();

  // A removed member can no longer work on issues, so unassign their unfinished ones.
  await Issue.updateMany(
    { project: req.project._id, assignee: userId, status: { $ne: 'closed' } },
    { $set: { assignee: null } }
  );

  await req.project.populate([
    { path: 'owner', select: USER_FIELDS },
    { path: 'members', select: USER_FIELDS },
  ]);
  res.json({ project: serialize(req.project, req.user._id) });
});

module.exports = { listProjects, createProject, getProject, addMember, removeMember };
