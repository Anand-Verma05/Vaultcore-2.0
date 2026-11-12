const express = require('express');
const authRoutes = require('../modules/auth/auth.routes');
const accountRoutes = require('../modules/accounts/accounts.routes');
const adminRoutes = require('../modules/admin/admin.routes');
const transferRoutes = require('../modules/transactions/transactions.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/accounts', accountRoutes);
router.use('/admin', adminRoutes);
router.use('/transfers', transferRoutes);

module.exports = router;
