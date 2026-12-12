const mongoose = require('mongoose');
const { Issue } = require('../models/Issue');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { canTransition, allowedNextStatuses } = require('../utils/statusFlow');
const { findSimilar } = require('../utils/duplicate');

const USER_FIELDS = 'name email';
const EDITABLE_TEXT_FIELDS = [
  'title',
  'description',
  'stepsToReproduce',
  'expectedBehavior',
  'actualBehavior',
  'environment',
  'linkedUrl',
];

const SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  updated: { updatedAt: -1 },
  priority: { priorityRank: -1, createdAt: -1 },
};

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function populateIssue(issue) {
  await issue.populate([
    { path: 'assignee', select: USER_FIELDS },
    { path: 'createdBy', select: USER_FIELDS },
    { path: 'comments.author', select: USER_FIELDS },
    { path: 'activity.actor', select: USER_FIELDS },
  ]);
  return issue;
}

/** Issue plus what the current user may do with it, so the UI does not guess. */
function serialize(issue, req) {
  const json = issue.toJSON();
  delete json.__v;
  delete json.priorityRank;
  const createdById = issue.createdBy._id || issue.createdBy;
  return {
    issue: json,
    allowedNextStatuses: allowedNextStatuses(issue.status),
    canDelete: String(createdById) === String(req.user._id) || req.project.isOwner(req.user._id),
  };
}

/** Throws 422 unless `assigneeId` is empty or a member of the project. */
function checkAssignee(project, assigneeId) {
  if (!assigneeId) return null;
  if (!project.isMember(assigneeId)) {
    throw ApiError.unprocessable('Please fix the highlighted fields', {
      assignee: 'Assignee must be a member of this project',
    });
  }
  return assigneeId;
}

function memberName(project, userId) {
  if (!userId) return null;
  const member = project.members.find((m) => String(m._id || m) === String(userId));
  return member && member.name ? member.name : String(userId);
}

/* ------------------------------------------------------------------ */

/** GET /api/projects/:id/issues - filter, search, sort and paginate. */
const listIssues = asyncHandler(async (req, res) => {
  const { status, priority, assignee, search, sort = 'newest' } = req.query;
  const page = req.query.page || 1;
  const limit = req.query.limit || 10;

  const filter = { project: req.project._id };
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (assignee === 'unassigned') filter.assignee = null;
  else if (assignee === 'me') filter.assignee = req.user._id;
  else if (assignee) filter.assignee = new mongoose.Types.ObjectId(assignee);
  if (search) filter.title = { $regex: escapeRegex(search), $options: 'i' };

  // The count uses the *same* filter as the page query, so totals always
  // match what the user is looking at.
  const [items, total] = await Promise.all([
    Issue.find(filter)
      .select('title priority status resolution assignee createdBy createdAt updatedAt')
      .populate('assignee', USER_FIELDS)
      .populate('createdBy', USER_FIELDS)
      .sort(SORTS[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Issue.countDocuments(filter),
  ]);

  res.json({ items, page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });
});

/** POST /api/projects/:id/issues */
const createIssue = asyncHandler(async (req, res) => {
  const assignee = checkAssignee(req.project, req.body.assignee);

  const fields = {};
  for (const field of EDITABLE_TEXT_FIELDS) if (req.body[field] !== undefined) fields[field] = req.body[field];

  const issue = await Issue.create({
    ...fields,
    priority: req.body.priority || 'medium',
    assignee,
    project: req.project._id,
    createdBy: req.user._id,
    activity: [{ actor: req.user._id, type: 'created' }],
  });

  await populateIssue(issue);
  res.status(201).json(serialize(issue, req));
});

/** GET /api/projects/:id/issues/similar?title=...&excludeId=... - duplicate warning. */
const similarIssues = asyncHandler(async (req, res) => {
  const filter = { project: req.project._id, status: { $ne: 'closed' } };
  if (req.query.excludeId && mongoose.Types.ObjectId.isValid(req.query.excludeId)) {
    filter._id = { $ne: req.query.excludeId };
  }

  const candidates = await Issue.find(filter)
    .select('title status priority assignee')
    .populate('assignee', 'name')
    .lean();

  const matches = findSimilar(req.query.title, candidates).map(({ candidate, score }) => ({
    _id: candidate._id,
    title: candidate.title,
    status: candidate.status,
    priority: candidate.priority,
    assignee: candidate.assignee,
    score,
  }));

  res.json({ matches });
});

/** GET /api/issues/:id */
const getIssue = asyncHandler(async (req, res) => {
  await populateIssue(req.issue);
  res.json(serialize(req.issue, req));
});

/** PATCH /api/issues/:id - partial update with status rules and activity log. */
const updateIssue = asyncHandler(async (req, res) => {
  const { issue, project, user } = req;
  const { status, resolution, priority } = req.body;
  await project.populate('members', 'name');

  // Plain text fields
  for (const field of EDITABLE_TEXT_FIELDS) {
    if (req.body[field] !== undefined) issue[field] = req.body[field];
  }

  // Priority
  if (priority && priority !== issue.priority) {
    issue.activity.push({ actor: user._id, type: 'priority', from: issue.priority, to: priority });
    issue.priority = priority;
  }

  // Assignee ('' or null means unassign)
  if (req.body.assignee !== undefined) {
    const next = checkAssignee(project, req.body.assignee);
    const current = issue.assignee ? String(issue.assignee) : null;
    if ((next ? String(next) : null) !== current) {
      issue.activity.push({
        actor: user._id,
        type: 'assignee',
        from: memberName(project, current),
        to: memberName(project, next),
      });
      issue.assignee = next;
    }
  }

  // Status workflow
  if (status && status !== issue.status) {
    if (!canTransition(issue.status, status)) {
      throw ApiError.unprocessable(`Cannot move an issue from "${issue.status}" to "${status}"`, {
        status: `Allowed next status: ${allowedNextStatuses(issue.status).join(' or ')}`,
      });
    }

    if (status === 'resolved') {
      if (!resolution) {
        throw ApiError.unprocessable('Choose a resolution before resolving', {
          resolution: 'Resolution is required when resolving an issue',
        });
      }
      issue.resolution = resolution;
      issue.resolvedAt = new Date();
    } else if (status === 'open' || status === 'in-progress') {
      // Reopened: the old resolution no longer applies.
      issue.resolution = null;
      issue.resolvedAt = null;
    }

    issue.activity.push({ actor: user._id, type: 'status', from: issue.status, to: status });
    issue.status = status;
  } else if (resolution !== undefined && resolution !== issue.resolution) {
    // Changing only the resolution is allowed once an issue is resolved or closed.
    if (!['resolved', 'closed'].includes(issue.status)) {
      throw ApiError.unprocessable('Only resolved or closed issues can have a resolution', {
        resolution: 'Resolve the issue first',
      });
    }
    issue.resolution = resolution;
  }

  await issue.save();
  await populateIssue(issue);
  res.json(serialize(issue, req));
});

/** DELETE /api/issues/:id - only the issue's creator or the project owner. */
const deleteIssue = asyncHandler(async (req, res) => {
  const isCreator = String(req.issue.createdBy) === String(req.user._id);
  if (!isCreator && !req.project.isOwner(req.user._id)) {
    throw ApiError.forbidden('Only the person who reported this issue or the project owner can delete it');
  }
  await req.issue.deleteOne();
  res.status(204).end();
});

/** POST /api/issues/:id/comments */
const addComment = asyncHandler(async (req, res) => {
  const { issue, user } = req;
  issue.comments.push({ author: user._id, text: req.body.text });
  issue.activity.push({ actor: user._id, type: 'comment' });
  await issue.save();
  await populateIssue(issue);
  res.status(201).json(serialize(issue, req));
});

module.exports = {
  listIssues,
  createIssue,
  similarIssues,
  getIssue,
  updateIssue,
  deleteIssue,
  addComment,
};
