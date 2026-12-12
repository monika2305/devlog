const { body, query, param } = require('express-validator');
const { STATUSES, RESOLUTIONS } = require('../utils/statusFlow');
const { PRIORITIES, LABELS } = require('../models/Issue');

const optionalText = (field, label, max) =>
  body(field).optional({ values: 'null' }).isString().withMessage(`${label} must be text`).bail()
    .trim().isLength({ max }).withMessage(`${label} must be at most ${max} characters`);

const objectIdOrNull = (field, label) =>
  body(field).optional({ values: 'null' }).custom((value) => value === '' || /^[a-f\d]{24}$/i.test(value))
    .withMessage(`${label} is not valid`);

/* ---------- auth ---------- */

const register = [
  body('name').isString().withMessage('Name is required').bail().trim()
    .isLength({ min: 2, max: 60 }).withMessage('Name must be 2-60 characters'),
  body('email').isString().withMessage('Email is required').bail().trim()
    .isEmail().withMessage('Enter a valid email address').normalizeEmail({ gmail_remove_dots: false }),
  body('password').isString().withMessage('Password is required').bail()
    .isLength({ min: 8, max: 72 }).withMessage('Password must be 8-72 characters')
    .matches(/[A-Za-z]/).withMessage('Password must contain a letter')
    .matches(/\d/).withMessage('Password must contain a number'),
];

const login = [
  body('email').isString().withMessage('Email is required').bail().trim()
    .isEmail().withMessage('Enter a valid email address').normalizeEmail({ gmail_remove_dots: false }),
  body('password').isString().notEmpty().withMessage('Password is required'),
];

/* ---------- projects ---------- */

const createProject = [
  body('name').isString().withMessage('Project name is required').bail().trim()
    .isLength({ min: 2, max: 80 }).withMessage('Project name must be 2-80 characters'),
  optionalText('description', 'Description', 500),
];

const addMember = [
  body('email').isString().withMessage('Email is required').bail().trim()
    .isEmail().withMessage('Enter a valid email address').normalizeEmail({ gmail_remove_dots: false }),
];

const memberParam = [param('userId').isMongoId().withMessage('Invalid user id')];

/* ---------- issues ---------- */

const issueFields = [
  optionalText('description', 'Description', 5000),
  optionalText('stepsToReproduce', 'Steps to reproduce', 3000),
  optionalText('expectedBehavior', 'Expected behaviour', 1000),
  optionalText('actualBehavior', 'Actual behaviour', 1000),
  optionalText('environment', 'Environment', 200),
  body('linkedUrl').optional({ values: 'falsy' })
    .isURL({ require_protocol: true, protocols: ['http', 'https'] })
    .withMessage('Linked PR/commit must be a full URL starting with http:// or https://'),
  body('priority').optional().isIn(PRIORITIES).withMessage(`Priority must be one of: ${PRIORITIES.join(', ')}`),
  objectIdOrNull('assignee', 'Assignee'),
  body('dueDate').optional({ values: 'falsy' }).isISO8601().withMessage('Due date must be a valid date').bail()
    .custom((v) => new Date(v).getFullYear() < 2100).withMessage('Due date is too far in the future'),
  body('labels').optional().isArray({ max: LABELS.length }).withMessage('Labels must be a list').bail()
    .custom((list) => list.every((l) => LABELS.includes(l))).withMessage(`Labels must be from: ${LABELS.join(', ')}`),
];

const title = (required) => {
  const chain = body('title');
  return (required ? chain : chain.optional())
    .isString().withMessage('Title is required').bail().trim()
    .isLength({ min: 3, max: 150 }).withMessage('Title must be 3-150 characters');
};

const createIssue = [title(true), ...issueFields];

const updateIssue = [
  title(false),
  ...issueFields,
  body('status').optional().isIn(STATUSES).withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
  body('resolution').optional({ values: 'null' }).isIn(RESOLUTIONS)
    .withMessage(`Resolution must be one of: ${RESOLUTIONS.join(', ')}`),
];

const listIssues = [
  query('status').optional().isIn(STATUSES).withMessage('Invalid status filter'),
  query('priority').optional().isIn(PRIORITIES).withMessage('Invalid priority filter'),
  query('assignee').optional().custom((v) => v === 'unassigned' || v === 'me' || /^[a-f\d]{24}$/i.test(v))
    .withMessage('Invalid assignee filter'),
  query('search').optional().isString().trim().isLength({ max: 100 }).withMessage('Search is too long'),
  query('label').optional().isIn(LABELS).withMessage('Invalid label filter'),
  query('overdue').optional().isIn(['true', 'false']).withMessage('overdue must be true or false'),
  query('sort').optional().isIn(['newest', 'oldest', 'priority', 'updated', 'due']).withMessage('Invalid sort option'),
  query('page').optional().isInt({ min: 1, max: 10000 }).withMessage('page must be 1-10000').toInt(),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('limit must be 1-50').toInt(),
];

const similarIssues = [
  query('title').isString().withMessage('title is required').bail().trim()
    .isLength({ min: 1, max: 150 }).withMessage('title must be 1-150 characters'),
];

const search = [
  query('q').isString().withMessage('q is required').bail().trim()
    .isLength({ min: 1, max: 100 }).withMessage('q must be 1-100 characters'),
];

const notificationId = [param('id').isMongoId().withMessage('Invalid notification id')];

const addComment = [
  body('text').isString().withMessage('Comment is required').bail().trim()
    .isLength({ min: 1, max: 2000 }).withMessage('Comment must be 1-2000 characters'),
];

module.exports = {
  register,
  login,
  createProject,
  addMember,
  memberParam,
  createIssue,
  updateIssue,
  listIssues,
  similarIssues,
  addComment,
  search,
  notificationId,
};
