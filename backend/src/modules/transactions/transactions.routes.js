const express = require('express');
const validate = require('../../middleware/validate');
const { requireAuth } = require('../../middleware/auth');
const { requireRole } = require('../../middleware/requireRole');
const { transferBody, transferHeaders } = require('./transactions.schema');
const controller = require('./transactions.controller');

const router = express.Router();

router.use(requireAuth);

router.post(
  '/',
  requireRole('CUSTOMER'),
  validate({ headers: transferHeaders, body: transferBody }),
  controller.createTransfer
);

module.exports = router;
