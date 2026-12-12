const express = require('express');
const projects = require('../controllers/projectController');
const issues = require('../controllers/issueController');
const { projectStats } = require('../controllers/statsController');
const { projectAnalytics } = require('../controllers/analyticsController');
const { scanDuplicates } = require('../controllers/duplicateController');
const { teamPulse } = require('../controllers/pulseController');
const requireAuth = require('../middleware/auth');
const { loadProject, requireOwner } = require('../middleware/access');
const validate = require('../middleware/validate');
const rules = require('../validators');

const router = express.Router();

router.use(requireAuth);

router.get('/', projects.listProjects);
router.post('/', rules.createProject, validate, projects.createProject);

// Everything below needs the user to be a member of :id
router.get('/:id', loadProject, projects.getProject);
router.post('/:id/members', loadProject, requireOwner, rules.addMember, validate, projects.addMember);
router.delete('/:id/members/:userId', loadProject, requireOwner, rules.memberParam, validate, projects.removeMember);

router.get('/:id/stats', loadProject, projectStats);
router.get('/:id/analytics', loadProject, projectAnalytics);
router.get('/:id/board', loadProject, issues.boardIssues);
router.get('/:id/duplicates', loadProject, scanDuplicates);
router.get('/:id/pulse', loadProject, teamPulse);

// Fixed paths like /similar and /export must come before any '/:id/issues/:issueId'-style route
router.get('/:id/issues/similar', loadProject, rules.similarIssues, validate, issues.similarIssues);
router.get('/:id/issues/export', loadProject, rules.listIssues, validate, issues.exportIssues);
router.get('/:id/issues', loadProject, rules.listIssues, validate, issues.listIssues);
router.post('/:id/issues', loadProject, rules.createIssue, validate, issues.createIssue);

module.exports = router;
