const mongoose = require('mongoose');
const { Issue } = require('../models/Issue');
const { Notification } = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { canTransition, allowedNextStatuses } = require('../utils/statusFlow');
const { findSimilar } = require('../utils/duplicate');
const notify = require('../utils/notify');
const { toCsv } = require('../utils/csv');

const USER_FIELDS = 'name email';
const ACTIVE = ['open', 'in-progress'];
const LIST_FIELDS = 'title priority status resolution assignee createdBy createdAt updatedAt dueDate labels';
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
const dayString = (date) => (date ? new Date(date).toISOString().slice(0, 10) : null);

async function populateIssue(issue) {
  await issue.populate([
    { path: 'assignee', select: USER_FIELDS },
    { path: 'createdBy', select: USER_FIELDS },
    { path: 'comments.author', select: USER_FIELDS },
    { path: 'activity.actor', select: USER_FIELDS },
  ]);
  return issue;
}

/**
 * The full issue response: the issue, what the current user may do with it
 * (so the UI does not guess), and its duplicate links for Duplicate Detective.
 */
async function serialize(issue, req) {
  const json = issue.toJSON();
  delete json.__v;
  delete json.priorityRank;
  delete json.notDuplicateOf;
  const createdById = issue.createdBy._id || issue.createdBy;

  const [original, duplicates] = await Promise.all([
    issue.duplicateOf ? Issue.findById(issue.duplicateOf).select('title status').lean() : null,
    Issue.find({ duplicateOf: issue._id }).select('title status createdBy createdAt').populate('createdBy', 'name').lean(),
  ]);

  return {
    issue: { ...json, duplicateOf: original },
    duplicates,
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

/** Builds the Mongo filter shared by the list and the CSV export. */
function buildFilter(req) {
  const { status, priority, assignee, search, label, overdue } = req.query;
  const filter = { project: req.project._id };
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (assignee === 'unassigned') filter.assignee = null;
  else if (assignee === 'me') filter.assignee = req.user._id;
  else if (assignee) filter.assignee = new mongoose.Types.ObjectId(assignee);
  if (search) filter.title = { $regex: escapeRegex(search), $options: 'i' };
  if (label) filter.labels = label;
  if (overdue === 'true') {
    filter.dueDate = { $ne: null, $lt: new Date() };
    if (!status) filter.status = { $in: ACTIVE };
  }
  return filter;
}

/* ------------------------------------------------------------------ */

/** GET /api/projects/:id/issues - filter, search, sort and paginate. */
const listIssues = asyncHandler(async (req, res) => {
  const sort = req.query.sort || 'newest';
  const page = req.query.page || 1;
  const limit = req.query.limit || 10;
  const filter = buildFilter(req);

  let items;
  if (sort === 'due') {
    // Soonest due date first, issues without a due date last. find() would
    // put nulls first, so this one sort uses an aggregation.
    const ids = await Issue.aggregate([
      { $match: filter },
      { $addFields: { noDue: { $cond: [{ $eq: ['$dueDate', null] }, 1, 0] } } },
      { $sort: { noDue: 1, dueDate: 1, createdAt: -1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit },
      { $project: { _id: 1 } },
    ]);
    const order = ids.map((d) => String(d._id));
    const docs = await Issue.find({ _id: { $in: order } })
      .select(LIST_FIELDS)
      .populate('assignee', USER_FIELDS)
      .populate('createdBy', USER_FIELDS)
      .lean();
    items = docs.sort((a, b) => order.indexOf(String(a._id)) - order.indexOf(String(b._id)));
  } else {
    items = await Issue.find(filter)
      .select(LIST_FIELDS)
      .populate('assignee', USER_FIELDS)
      .populate('createdBy', USER_FIELDS)
      .sort(SORTS[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();
  }

  // The count uses the *same* filter as the page query, so totals always
  // match what the user is looking at.
  const total = await Issue.countDocuments(filter);
  res.json({ items, page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });
});

/** GET /api/projects/:id/issues/export - the current filtered list as CSV. */
const exportIssues = asyncHandler(async (req, res) => {
  const issues = await Issue.find(buildFilter(req))
    .select(`${LIST_FIELDS} resolvedAt environment`)
    .populate('assignee', 'name')
    .populate('createdBy', 'name')
    .sort({ createdAt: -1 })
    .limit(5000)
    .lean();

  const csv = toCsv(
    ['ID', 'Title', 'Status', 'Priority', 'Labels', 'Assignee', 'Reporter', 'Due date', 'Resolution', 'Created', 'Resolved'],
    issues.map((i) => [
      String(i._id).slice(-6),
      i.title,
      i.status,
      i.priority,
      (i.labels || []).join('; '),
      i.assignee ? i.assignee.name : '',
      i.createdBy ? i.createdBy.name : '',
      dayString(i.dueDate) || '',
      i.resolution || '',
      dayString(i.createdAt),
      dayString(i.resolvedAt) || '',
    ])
  );

  const safeName = req.project.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="${safeName}-issues.csv"`);
  res.send(`﻿${csv}`); // the BOM makes Excel read UTF-8 correctly
});

/** GET /api/projects/:id/board - every issue, grouped by status, for the Kanban board. */
const boardIssues = asyncHandler(async (req, res) => {
  const issues = await Issue.find({ project: req.project._id })
    .select(LIST_FIELDS)
    .populate('assignee', USER_FIELDS)
    .populate('createdBy', 'name')
    .sort({ priorityRank: -1, updatedAt: -1 })
    .limit(500)
    .lean();

  const columns = { open: [], 'in-progress': [], resolved: [], closed: [] };
  for (const issue of issues) columns[issue.status].push(issue);
  res.json({ columns });
});

/** POST /api/projects/:id/issues */
const createIssue = asyncHandler(async (req, res) => {
  const assignee = checkAssignee(req.project, req.body.assignee);

  const fields = {};
  for (const field of EDITABLE_TEXT_FIELDS) if (req.body[field] !== undefined) fields[field] = req.body[field];

  const issue = await Issue.create({
    ...fields,
    priority: req.body.priority || 'medium',
    dueDate: req.body.dueDate || null,
    labels: req.body.labels || [],
    assignee,
    project: req.project._id,
    createdBy: req.user._id,
    activity: [{ actor: req.user._id, type: 'created' }],
  });

  await notify({ recipients: [assignee], actor: req.user._id, type: 'assigned', issue });

  await populateIssue(issue);
  res.status(201).json(await serialize(issue, req));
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
    .limit(500)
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
  res.json(await serialize(req.issue, req));
});

/** PATCH /api/issues/:id - partial update with status rules, activity log and notifications. */
const updateIssue = asyncHandler(async (req, res) => {
  const { issue, project, user } = req;
  const { status, resolution, priority } = req.body;
  await project.populate('members', 'name');
  const pending = []; // notifications to send once the save succeeds

  // Plain text fields
  for (const field of EDITABLE_TEXT_FIELDS) {
    if (req.body[field] !== undefined) issue[field] = req.body[field];
  }

  // Priority
  if (priority && priority !== issue.priority) {
    issue.activity.push({ actor: user._id, type: 'priority', from: issue.priority, to: priority });
    issue.priority = priority;
  }

  // Due date ('' or null clears it)
  if (req.body.dueDate !== undefined) {
    const next = req.body.dueDate ? new Date(req.body.dueDate) : null;
    if (dayString(next) !== dayString(issue.dueDate)) {
      issue.activity.push({ actor: user._id, type: 'due', from: dayString(issue.dueDate), to: dayString(next) });
      issue.dueDate = next;
    }
  }

  // Labels
  if (Array.isArray(req.body.labels)) {
    const next = [...new Set(req.body.labels)].sort();
    const current = [...issue.labels].sort();
    if (next.join(',') !== current.join(',')) {
      issue.activity.push({ actor: user._id, type: 'labels', from: current.join(', ') || null, to: next.join(', ') || null });
      issue.labels = next;
    }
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
      pending.push({ recipients: [next], type: 'assigned' });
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
    pending.push({ recipients: [issue.createdBy, issue.assignee], type: 'status', detail: `${issue.status}>${status}` });
    issue.status = status;
  } else if (resolution !== undefined && resolution !== issue.resolution) {
    // Changing only the resolution is allowed once an issue is resolved or closed.
    if (!['resolved', 'closed'].includes(issue.status)) {
      throw ApiError.unprocessable('Only resolved or closed issues can have a resolution', {
        resolution: 'Resolve the issue first',
      });
    }
    if (!resolution) {
      throw ApiError.unprocessable('A resolved issue must keep a resolution', {
        resolution: 'Resolution cannot be removed from a resolved or closed issue',
      });
    }
    issue.resolution = resolution;
  }

  await issue.save();
  for (const n of pending) await notify({ ...n, actor: user._id, issue });

  await populateIssue(issue);
  res.json(await serialize(issue, req));
});

/** DELETE /api/issues/:id - only the issue's creator or the project owner. */
const deleteIssue = asyncHandler(async (req, res) => {
  const isCreator = String(req.issue.createdBy) === String(req.user._id);
  if (!isCreator && !req.project.isOwner(req.user._id)) {
    throw ApiError.forbidden('Only the person who reported this issue or the project owner can delete it');
  }
  await Promise.all([
    req.issue.deleteOne(),
    Notification.deleteMany({ issue: req.issue._id }),
    // Issues that pointed at this one as their original are no longer duplicates of anything.
    Issue.updateMany({ duplicateOf: req.issue._id }, { $set: { duplicateOf: null } }),
  ]);
  res.status(204).end();
});

/** POST /api/issues/:id/comments - notifies the reporter and the assignee. */
const addComment = asyncHandler(async (req, res) => {
  const { issue, user } = req;
  issue.comments.push({ author: user._id, text: req.body.text });
  issue.activity.push({ actor: user._id, type: 'comment' });
  await issue.save();
  await notify({
    recipients: [issue.createdBy, issue.assignee],
    actor: user._id,
    type: 'comment',
    issue,
    detail: req.body.text.slice(0, 140),
  });
  await populateIssue(issue);
  res.status(201).json(await serialize(issue, req));
});

module.exports = {
  serialize,
  populateIssue,
  listIssues,
  exportIssues,
  boardIssues,
  createIssue,
  similarIssues,
  getIssue,
  updateIssue,
  deleteIssue,
  addComment,
};
