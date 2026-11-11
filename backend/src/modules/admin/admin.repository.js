// SQL for admin actions. These queries have NO owner filter on purpose:
// admins may act on any account. That is why they live in their own module,
// so customer-facing code can never pick one up by accident.
const pool = require('../../db/pool');

async function findAccountByIdForUpdate(id, db = pool) {
  const { rows } = await db.query('SELECT * FROM accounts WHERE id = $1 FOR UPDATE', [id]);
  return rows[0];
}

async function updateAccountStatus(id, status, db = pool) {
  const { rows } = await db.query('UPDATE accounts SET status = $2 WHERE id = $1 RETURNING *', [id, status]);
  return rows[0];
}

async function insertStatusChange({ accountId, changedBy, fromStatus, toStatus, reason }, db = pool) {
  await db.query(
    `INSERT INTO account_status_changes (account_id, changed_by, from_status, to_status, reason)
     VALUES ($1, $2, $3, $4, $5)`,
    [accountId, changedBy, fromStatus, toStatus, reason]
  );
}

// Optional filters with ONE fixed query: "($1 IS NULL OR col = $1)".
// A filter that wasn't given is passed as null and switches itself off.
// The casts (::account_status, ::text) tell PostgreSQL the type of a null parameter.
async function searchAccounts({ status, email, limit, offset }, db = pool) {
  const { rows } = await db.query(
    `SELECT a.*, u.email AS owner_email
     FROM accounts a
     JOIN users u ON u.id = a.user_id
     WHERE ($1::account_status IS NULL OR a.status = $1)
       AND ($2::text IS NULL OR u.email = $2)
     ORDER BY a.created_at DESC, a.id DESC
     LIMIT $3 OFFSET $4`,
    [status ?? null, email ?? null, limit, offset]
  );
  return rows;
}

module.exports = { findAccountByIdForUpdate, updateAccountStatus, insertStatusChange, searchAccounts };
