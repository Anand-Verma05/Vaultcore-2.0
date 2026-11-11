
const express = require('express');
const crypto = require('node:crypto');
const pinoHttp = require('pino-http');
const cookieParser = require('cookie-parser');

const logger = require('./config/logger');
const pool = require('./db/pool');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// 1. Request logging — must come first.
app.use(
  pinoHttp({
    logger,
    genReqId: (req, res) => {
      const incomingId = req.headers['x-request-id'];

      const requestId =
        typeof incomingId === 'string' &&
        /^[a-zA-Z0-9._:-]{1,128}$/.test(incomingId)
          ? incomingId
          : crypto.randomUUID();

      res.setHeader('X-Request-Id', requestId);

      return requestId;
    },
    // One short line per request instead of every header.
    serializers: {
      req: (req) => ({ id: req.id, method: req.method, url: req.url }),
      res: (res) => ({ statusCode: res.statusCode }),
    },
    customLogLevel: (req, res, err) => {
      if (err || res.statusCode >= 500) return 'error';
      if (res.statusCode >= 400) return 'warn';
      return 'info';
    },
    customSuccessMessage: (req, res) => `${req.method} ${req.originalUrl} -> ${res.statusCode}`,
    customErrorMessage: (req, res) => `${req.method} ${req.originalUrl} -> ${res.statusCode}`,
  })
);

// 2. Parse JSON request bodies (maximum 10 KB).
app.use(express.json({ limit: '10kb' }));

// 3. Parse cookies.
app.use(cookieParser());

// 4. Health check: also proves the database answers (503 if it doesn't).
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({ status: 'ok', db: 'up' });
  } catch (err) {
    req.log.warn({ err }, 'Health check: database unreachable');
    res.status(503).json({ status: 'degraded', db: 'down' });
  }
});

// 5. Versioned API routes.
app.use('/api/v1', routes);

// 6. Handle unknown routes.
app.use(notFound);

// 7. Centralized error handler — always last.
app.use(errorHandler);

module.exports = app;
