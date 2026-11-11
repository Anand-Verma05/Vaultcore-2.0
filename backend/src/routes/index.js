const express = require('express');
const authRoutes = require('../modules/auth/auth.routes');
const accountRoutes = require('../modules/accounts/accounts.routes');
const adminRoutes = require('../modules/admin/admin.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/accounts', accountRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
