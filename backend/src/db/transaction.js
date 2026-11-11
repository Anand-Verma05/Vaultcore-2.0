// Runs fn(client) inside BEGIN/COMMIT on ONE connection.
// Any error -> ROLLBACK and re-throw. The connection always goes back to the pool.
// Every query inside fn must use the `client` it receives, never `pool`
// (pool.query would grab a different connection, outside this transaction).
const pool = require('./pool');

async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { withTransaction };
