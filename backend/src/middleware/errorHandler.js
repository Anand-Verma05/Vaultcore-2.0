const { z } = require('zod');
const AppError = require('../utils/AppError');
const env = require('../config/env');

// PostgreSQL SQLSTATE codes -> HTTP. Services catch the cases they care about
// (e.g. EMAIL_TAKEN); this map is the safety net for everything else.
const postgresErrors = {
  23505: { status: 409, code: 'CONFLICT', message: 'This record already exists' },
  23503: { status: 409, code: 'REFERENCE_ERROR', message: 'A referenced record does not exist' },
  23514: { status: 422, code: 'RULE_VIOLATION', message: 'The request breaks a data rule' },
  '22P02': { status: 400, code: 'INVALID_INPUT', message: 'A value has an invalid format' },
  '40P01': { status: 503, code: 'RETRY', message: 'Temporary conflict, please retry' },
  40001: { status: 503, code: 'RETRY', message: 'Temporary conflict, please retry' },
};

function sendError(res, status, code, message, details = []) {
  return res.status(status).json({ error: { code, message, details } });
}

// Handles requests to routes that don't exist.
function notFound(req, res) {
  return sendError(res, 404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`);
}

// Centralized error handler.
// IMPORTANT: Express identifies error-handling middleware by its four parameters.
function errorHandler(err, req, res, next) {
  // If a response was already partly sent, Express must close the connection itself.
  if (res.headersSent) return next(err);

  // 1. Expected application errors.
  if (err instanceof AppError) {
    return sendError(res, err.status, err.code, err.message, err.details);
  }

  // 2. Zod validation errors.
  if (err instanceof z.ZodError) {
    const details = err.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
    return sendError(res, 400, 'VALIDATION_ERROR', 'Request validation failed', details);
  }

  // 3. Body-parser errors.
  if (err.type === 'entity.parse.failed') {
    return sendError(res, 400, 'INVALID_JSON', 'Request body contains invalid JSON');
  }
  if (err.type === 'entity.too.large') {
    return sendError(res, 413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
  }

  // 4. Known PostgreSQL errors. Logged at warn: a constraint firing usually means
  //    a check is missing in the service layer, so it is worth seeing.
  const pg = postgresErrors[err.code];
  if (pg) {
    req.log.warn({ pgCode: err.code, constraint: err.constraint, detail: err.detail }, 'Database error');
    return sendError(res, pg.status, pg.code, pg.message);
  }

  // 5. Anything else is a bug: log everything, reveal nothing in production.
  res.err = err; // pino-http logs this with the request line (one log entry, full stack)
  const message = env.NODE_ENV === 'production' ? 'Something went wrong' : err.message;
  return sendError(res, 500, 'INTERNAL_ERROR', message);
}

module.exports = { notFound, errorHandler };
