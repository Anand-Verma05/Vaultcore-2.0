const express = require('express');
const validate = require('../../middleware/validate');
const { registerSchema, loginSchema } = require('./auth.schema');
const controller = require('./auth.controller');

const router = express.Router();

router.post('/register', validate({ body: registerSchema }), controller.register);
router.post('/login', validate({ body: loginSchema }), controller.login);

module.exports = router;
