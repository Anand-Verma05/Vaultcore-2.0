
const pool = require('../../db/pool');

// 1. Claim an idempotency key.
// Returns the newly created transaction, or undefined if the key already exists.
async function claim(
  {
    userId,
    idempotencyKey,
    type,
    fromAccountId,
    toAccountId,
    amount,
    description,
    requestHash,
  },
  db = pool
) {
  const { rows } = await db.query(
    `INSERT INTO transactions (
       initiated_by,
       idempotency_key,
       type,
       from_account_id,
       to_account_id,
       amount,
       description,
       request_hash
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (initiated_by, idempotency_key)
     DO NOTHING
     RETURNING *`,
    [
      userId,
      idempotencyKey,
      type,
      fromAccountId,
      toAccountId,
      amount,
      description ?? null,
      requestHash,
    ]
  );

  return rows[0];
}

// 2. Find the original transaction when the key was already used.
async function findByKey(userId, idempotencyKey, db = pool) {
  const { rows } = await db.query(
    `SELECT *
     FROM transactions
     WHERE initiated_by = $1
       AND idempotency_key = $2`,
    [userId, idempotencyKey]
  );

  return rows[0];
}

// 3. Lock both accounts in a consistent order.
async function lockAccounts(ids, db = pool) {
  const { rows } = await db.query(
    `SELECT
       id,
       user_id,
       status,
       currency,
       balance,
       allow_negative
     FROM accounts
     WHERE id = ANY($1::uuid[])
     ORDER BY id
     FOR NO KEY UPDATE`,
    [ids]
  );

  return rows;
}

// 4. Add or subtract money from an account.
// delta is negative for debit and positive for credit.
async function adjustBalance(accountId, delta, db = pool) {
  const { rows } = await db.query(
    `UPDATE accounts
     SET balance = balance + $2
     WHERE id = $1
     RETURNING balance`,
    [accountId, delta]
  );

  return rows[0]?.balance;
}

// 5. Insert both ledger entries in one SQL statement.
async function insertLedgerPair(
  {
    transactionId,
    fromId,
    toId,
    amount,
    fromBalanceAfter,
    toBalanceAfter,
  },
  db = pool
) {
  const { rows } = await db.query(
    `INSERT INTO ledger_entries (
       transaction_id,
       account_id,
       entry_type,
       amount,
       balance_after
     )
     VALUES
       ($1, $2, 'DEBIT',  $4, $5),
       ($1, $3, 'CREDIT', $4, $6)
     RETURNING *`,
    [
      transactionId,
      fromId,
      toId,
      amount,
      fromBalanceAfter,
      toBalanceAfter,
    ]
  );

  return rows;
}

// 6. Mark the transaction successful.
async function markCompleted(id, db = pool) {
  const { rows } = await db.query(
    `UPDATE transactions
     SET status = 'COMPLETED',
         completed_at = now()
     WHERE id = $1
     RETURNING *`,
    [id]
  );

  return rows[0];
}

// 7. Record a business-rule failure.
async function markFailed(id, reason, db = pool) {
  const { rows } = await db.query(
    `UPDATE transactions
     SET status = 'FAILED',
         failure_reason = $2,
         completed_at = now()
     WHERE id = $1
     RETURNING *`,
    [id, reason]
  );

  return rows[0];
}

module.exports = {
  claim,
  findByKey,
  lockAccounts,
  adjustBalance,
  insertLedgerPair,
  markCompleted,
  markFailed,
};
