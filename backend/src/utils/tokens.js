const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');

const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// Access token: a signed (NOT encrypted) JWT. Anyone can read the payload,
// so it only holds the user id (`sub` = subject) and role. Never put secrets in it.
function signAccessToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, env.JWT_ACCESS_SECRET, {
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    algorithm: 'HS256',
  });
}

// Pin the algorithm: never let the token itself choose how it is checked.
function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
}

// Refresh token: 64 random bytes. Unguessable, means nothing by itself.
function generateRefreshToken() {
  return crypto.randomBytes(64).toString('base64url');
}

// Only this hash is stored. A fast hash is fine here: unlike a password,
// a 64-byte random value can't be guessed, so bcrypt's slowness isn't needed.
function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

module.exports = {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_MS,
  signAccessToken,
  verifyAccessToken,
  generateRefreshToken,
  hashToken,
};
