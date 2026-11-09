// One shared PostgreSQL connection pool for the whole app.
const { Pool, types } = require('pg');
const env = require('../config/env');

// PostgreSQL BIGINT (type id 20) arrives from the pg driver as a string,
// so '500' + 100 would be '500100'. Balances are BIGINT paise, so parse them
// to JS numbers (safe up to about 9 x 10^15).
types.setTypeParser(20, (value) => parseInt(value, 10));

const pool = new Pool({
  connectionString: env.NODE_ENV === 'test' ? env.TEST_DATABASE_URL : env.DATABASE_URL,
  max: 10, // at most 10 open connections
  idleTimeoutMillis: 30_000, // close connections that have been idle for 30 s
  connectionTimeoutMillis: 5_000, // give up after 5 s instead of hanging
});

// Without this handler, an idle connection dropped by the server would crash the process.
pool.on('error', (err) => {
  console.error('Unexpected error on idle PostgreSQL client:', err.message);
});

module.exports = pool;
