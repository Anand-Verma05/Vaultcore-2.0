// HTTP only: read validated input, call the service, send the response.
// No try/catch: Express 5 forwards thrown errors to errorHandler.
const authService = require('./auth.service');

async function register(req, res) {
  const user = await authService.register(req.valid.body);
  res.status(201).json({ user });
}

async function login(req, res) {
  const user = await authService.login(req.valid.body);
  // Step 10 adds the access token + refresh cookie here.
  res.status(200).json({ user });
}

module.exports = { register, login };
