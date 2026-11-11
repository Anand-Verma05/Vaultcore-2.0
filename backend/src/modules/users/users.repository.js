// SQL for the users table, and nothing else.
// Every function takes an optional `db` (defaults to the pool). Inside a
// transaction, pass the transaction's client instead so the query joins it.
const pool = require('../../db/pool');

const PUBLIC_COLUMNS = 'id, email, name, role, created_at';

async function findByEmail(email, db = pool) {
  const { rows } = await db.query('SELECT * FROM users WHERE email = $1', [email]);
  return rows[0];
}

async function findById(id, db = pool) {
  const { rows } = await db.query('SELECT * FROM users WHERE id = $1', [id]);
  return rows[0];
}

async function create({ email, name, passwordHash }, db = pool) {
  const { rows } = await db.query(
    `INSERT INTO users (email, name, password_hash)
     VALUES ($1, $2, $3)
     RETURNING ${PUBLIC_COLUMNS}`,
    [email, name, passwordHash]
  );
  return rows[0];
}

// One atomic UPDATE: the database does the counting, so two wrong attempts
// at the same moment can't both read the same old count.
// Inside an UPDATE, column names on the right-hand side mean the OLD value.
async function recordFailedLogin(id, db = pool) {
  const { rows } = await db.query(
    `UPDATE users
     SET failed_logins = failed_logins + 1,
         locked_until = CASE
           WHEN failed_logins + 1 >= 5 THEN now() + interval '15 minutes'
           ELSE locked_until
         END
     WHERE id = $1
     RETURNING failed_logins, locked_until`,
    [id]
  );
  return rows[0];
}

async function resetFailedLogins(id, db = pool) {
  await db.query('UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = $1', [id]);
}

// Locks the user's row until the transaction ends. Only useful with a
// transaction client: on the bare pool the lock would end immediately.
async function findByIdForUpdate(id, db = pool) {
  const { rows } = await db.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [id]);
  return rows[0];
}

module.exports = { findByEmail, findById, create, recordFailedLogin, resetFailedLogins,findByIdForUpdate };
