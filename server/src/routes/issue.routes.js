const express = require('express');
const issues = require('../controllers/issueController');
const duplicates = require('../controllers/duplicateController');
const requireAuth = require('../middleware/auth');
const { loadIssue } = require('../middleware/access');
const validate = require('../middleware/validate');
const rules = require('../validators');

const router = express.Router();

// loadIssue checks the user belongs to the issue's project on every route.
router.use(requireAuth);
router.use('/:id', loadIssue);

router.get('/:id', issues.getIssue);
router.patch('/:id', rules.updateIssue, validate, issues.updateIssue);
router.delete('/:id', issues.deleteIssue);
router.post('/:id/comments', rules.addComment, validate, issues.addComment);

// Duplicate Detective
router.post('/:id/duplicate', duplicates.markDuplicate);
router.delete('/:id/duplicate', duplicates.unlinkDuplicate);
router.post('/:id/not-duplicate', duplicates.notDuplicate);

module.exports = router;
