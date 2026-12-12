const express = require('express');
const controller = require('../controllers/notificationController');
const requireAuth = require('../middleware/auth');
const validate = require('../middleware/validate');
const rules = require('../validators');

const router = express.Router();

router.use(requireAuth);
router.get('/', controller.listNotifications);
// read-all must come before /:id/read
router.patch('/read-all', controller.markAllRead);
router.patch('/:id/read', rules.notificationId, validate, controller.markRead);

module.exports = router;
