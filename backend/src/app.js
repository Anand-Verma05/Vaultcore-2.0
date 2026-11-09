const express = require('express');
const pool = require('./db/pool');

const app = express();

app.use(express.json());

app.get('/', (req, res) => {
  res.status(200).json({ name: 'VaultCore 2.0' });
});

// Liveness + database check. Returns 503 (not a crash) when the DB is unreachable.
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({ status: 'ok', db: 'up' });
  } catch (err) {
    res.status(503).json({ status: 'degraded', db: 'down' });
  }
});

module.exports = app;
