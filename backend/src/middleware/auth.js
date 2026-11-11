// requireAuth: checks the access token. No database query: the JWT signature
// is the proof. Trade-off: a role change takes effect only when the token
// expires (at most 15 minutes).
const AppError = require('../utils/AppError');
const { verifyAccessToken } = require('../utils/tokens');

function requireAuth(req, res, next) {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Missing access token');
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    // Different codes on purpose: TOKEN_EXPIRED tells the frontend to call
    // /auth/refresh and retry; INVALID_TOKEN means log in again.
    if (err.name === 'TokenExpiredError') {
      throw new AppError(401, 'TOKEN_EXPIRED', 'Access token expired');
    }
    throw new AppError(401, 'INVALID_TOKEN', 'Access token is invalid');
  }

  if (!payload.sub) throw new AppError(401, 'INVALID_TOKEN', 'Access token is invalid');

  req.user = { id: payload.sub, role: payload.role };
  next();
}

module.exports = { requireAuth };
