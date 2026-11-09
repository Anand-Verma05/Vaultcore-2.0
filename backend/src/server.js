const env = require('./config/env'); // must be first: loads and validates .env
const app = require('./app');
const pool = require('./db/pool');

const server = app.listen(env.PORT, () => {
  console.log(`VaultCore is running on port ${env.PORT} (${env.NODE_ENV})`);
});

// Graceful shutdown: stop accepting requests, let in-flight ones finish,
// then close the database pool.
let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received, shutting down...`);

  server.close(async () => {
    await pool.end();
    console.log('HTTP server and DB pool closed.');
    process.exit(0);
  });

  // If something hangs (for example a stuck request), force exit after 10 s.
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT')); // Ctrl+C
process.on('SIGTERM', () => shutdown('SIGTERM')); // sent by hosting platforms
