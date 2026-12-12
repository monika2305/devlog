const express = require('express');
const issues = require('../controllers/issueController');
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

module.exports = router;
