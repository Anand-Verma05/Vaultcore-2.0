const express = require('express');
const validate = require('../../middleware/validate');
const { requireAuth } = require('../../middleware/auth');
const { registerSchema, loginSchema } = require('./auth.schema');
const controller = require('./auth.controller');

const router = express.Router();

router.post('/register', validate({ body: registerSchema }), controller.register);
router.post('/login', validate({ body: loginSchema }), controller.login);
router.post('/refresh', controller.refresh); // reads the httpOnly cookie, no body
router.post('/logout', controller.logout); // reads the httpOnly cookie, no body
router.get('/me', requireAuth, controller.me);

module.exports = router;
