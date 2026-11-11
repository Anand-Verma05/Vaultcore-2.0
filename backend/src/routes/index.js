const express = require('express');
const authRoutes = require('../modules/auth/auth.routes');
const accountRoutes = require('../modules/accounts/accounts.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/accounts', accountRoutes);

module.exports = router;
