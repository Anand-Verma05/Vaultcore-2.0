// HTTP only: read validated input, call the service, send the response.
// No try/catch: Express 5 forwards thrown errors to errorHandler.
const authService = require('./auth.service');
const env = require('../../config/env');
const { ACCESS_TOKEN_TTL_SECONDS, REFRESH_TOKEN_TTL_MS } = require('../../utils/tokens');

const REFRESH_COOKIE = 'refresh_token';

const cookieOptions = {
  httpOnly: true, // JavaScript can't read it, so an XSS bug can't steal it
  secure: env.NODE_ENV === 'production', // HTTPS only in production (localhost is plain HTTP)
  sameSite: 'strict', // never sent on requests coming from other sites (blocks CSRF)
  path: '/api/v1/auth', // sent ONLY to auth routes, not with every API call
};

function setRefreshCookie(res, token) {
  res.cookie(REFRESH_COOKIE, token, { ...cookieOptions, maxAge: REFRESH_TOKEN_TTL_MS });
}

async function register(req, res) {
  const user = await authService.register(req.valid.body);
  res.status(201).json({ user });
}

async function login(req, res) {
  const { user, accessToken, refreshToken } = await authService.login(req.valid.body);
  setRefreshCookie(res, refreshToken); // the refresh token NEVER goes in the JSON body
  res.status(200).json({ user, accessToken, expiresIn: ACCESS_TOKEN_TTL_SECONDS });
}

async function refresh(req, res) {
  const { accessToken, refreshToken } = await authService.refresh(req.cookies[REFRESH_COOKIE]);
  setRefreshCookie(res, refreshToken);
  res.status(200).json({ accessToken, expiresIn: ACCESS_TOKEN_TTL_SECONDS });
}

async function logout(req, res) {
  await authService.logout(req.cookies[REFRESH_COOKIE]);
  // Must use the same path, or the browser keeps the cookie.
  res.clearCookie(REFRESH_COOKIE, cookieOptions);
  res.status(204).end();
}

async function me(req, res) {
  const user = await authService.getMe(req.user.id);
  res.status(200).json({ user });
}

module.exports = { register, login, refresh, logout, me };
