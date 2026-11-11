const express = require('express');
const validate = require('../../middleware/validate');
const { requireAuth } = require('../../middleware/auth');
const { requireRole } = require('../../middleware/requireRole');
const { accountIdParams } = require('../accounts/accounts.schema');
const { statusBody, searchQuery } = require('./admin.schema');
const controller = require('./admin.controller');

const router = express.Router();

// Once, at the top: every admin route (including future ones) is locked down.
router.use(requireAuth, requireRole('ADMIN'));

router.get('/accounts', validate({ query: searchQuery }), controller.searchAccounts);
router.patch(
  '/accounts/:id/status',
  validate({ params: accountIdParams, body: statusBody }),
  controller.changeAccountStatus
);

module.exports = router;
