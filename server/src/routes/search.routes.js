const express = require('express');
const { search } = require('../controllers/searchController');
const requireAuth = require('../middleware/auth');
const validate = require('../middleware/validate');
const rules = require('../validators');

const router = express.Router();

router.get('/', requireAuth, rules.search, validate, search);

module.exports = router;
