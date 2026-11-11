const express = require('express');
const validate = require('../../middleware/validate');
const { requireAuth } = require('../../middleware/auth');
const { requireRole } = require('../../middleware/requireRole');
const { accountIdParams } = require('./accounts.schema');
const controller = require('./accounts.controller');

const router = express.Router();

// Once, at the top: every route below needs a logged-in user, and a new
// route added later can't forget it.
router.use(requireAuth);

router.post('/', requireRole('CUSTOMER'), controller.open); // admins/SYSTEM don't open accounts here
router.get('/', controller.list);
router.get('/:id', validate({ params: accountIdParams }), controller.getOne);

module.exports = router;
