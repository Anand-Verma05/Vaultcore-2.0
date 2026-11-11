// SQL for the refresh_tokens table. Only token HASHES ever reach the database.
const pool = require('../../db/pool');

async function insert({ userId, tokenHash, familyId, expiresAt }, db = pool) {
  await db.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, family_id, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [userId, tokenHash, familyId, expiresAt]
  );
}

// FOR UPDATE locks the row until the transaction ends. Two refreshes with the
// same token at the same moment: the second waits, then sees it already revoked.
async function findByHashForUpdate(tokenHash, db = pool) {
  const { rows } = await db.query('SELECT * FROM refresh_tokens WHERE token_hash = $1 FOR UPDATE', [tokenHash]);
  return rows[0];
}

async function revoke(id, db = pool) {
  await db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE id = $1', [id]);
}

// Kill every still-active token that descends from the same login.
async function revokeFamily(familyId, db = pool) {
  await db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL', [familyId]);
}

async function revokeByHash(tokenHash, db = pool) {
  await db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL', [tokenHash]);
}

module.exports = { insert, findByHashForUpdate, revoke, revokeFamily, revokeByHash };
