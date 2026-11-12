// SQL for the accounts table. Every function takes an optional `db`
// (defaults to the pool; pass a transaction client to join a transaction).
const pool = require('../../db/pool');

// Enum values are case-sensitive: 'CLOSED', not 'closed'.
async function countOpenByUser(userId, db = pool) {
  const { rows } = await db.query(
    `SELECT count(*) AS count
     FROM accounts
     WHERE user_id = $1
       AND status <> 'CLOSED'`,
    [userId]
  );
  return rows[0].count; // a number, thanks to the BIGINT type parser in pool.js
}

// account_number, balance, currency and status all come from column defaults.
async function create(userId, db = pool) {
  const { rows } = await db.query('INSERT INTO accounts (user_id) VALUES ($1) RETURNING *', [userId]);
  return rows[0];
}

async function listByUser(userId, db = pool) {
  const { rows } = await db.query(
    `SELECT * FROM accounts
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId]
  );
  return rows;
}

// Ownership lives IN the query: a row comes back only if it belongs to userId.
// Never look an account up by id alone in customer-facing code (that is IDOR).
async function findByIdForUser(id, userId, db = pool) {
  const { rows } = await db.query(
    `SELECT * FROM accounts
     WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );
  return rows[0];
}

// Resolves a recipient's account number to its id. Deliberately returns ONLY
// the id: a sender must never learn the recipient's balance, owner or status.
async function findByAccountNumber(accountNumber, db = pool) {
  const { rows } = await db.query('SELECT id FROM accounts WHERE account_number = $1', [accountNumber]);
  return rows[0];
}

module.exports = { countOpenByUser, create, listByUser, findByIdForUser, findByAccountNumber };
