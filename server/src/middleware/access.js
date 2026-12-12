const mongoose = require('mongoose');
const Project = require('../models/Project');
const { Issue } = require('../models/Issue');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/*
 * Access control lives here, in one place, so no route can forget it.
 *
 * Non-members get 404 rather than 403: telling them "forbidden" would leak
 * that the project or issue exists.
 */

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

/** For /api/projects/:id/... - loads the project and checks membership. */
const loadProject = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  if (!isValidId(id)) throw ApiError.notFound('Project not found');

  const project = await Project.findById(id);
  if (!project || !project.isMember(req.user._id)) throw ApiError.notFound('Project not found');

  req.project = project;
  next();
});

/**
 * For /api/issues/:id/... - the URL has no project id, so we load the issue,
 * then its project, and check membership of *that* project.
 */
const loadIssue = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  if (!isValidId(id)) throw ApiError.notFound('Issue not found');

  const issue = await Issue.findById(id);
  if (!issue) throw ApiError.notFound('Issue not found');

  const project = await Project.findById(issue.project);
  if (!project || !project.isMember(req.user._id)) throw ApiError.notFound('Issue not found');

  req.issue = issue;
  req.project = project;
  next();
});

/** Must run after loadProject or loadIssue. */
function requireOwner(req, res, next) {
  if (!req.project.isOwner(req.user._id)) {
    return next(ApiError.forbidden('Only the project owner can do this'));
  }
  return next();
}

module.exports = { loadProject, loadIssue, requireOwner };
