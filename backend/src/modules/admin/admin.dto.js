// Admins see a little more than customers do: who owns the account,
// and whether it is the SYSTEM account (allowNegative).
const { toAccountDTO } = require('../accounts/accounts.dto');

function toAdminAccountDTO(row) {
  return {
    ...toAccountDTO(row),
    userId: row.user_id,
    ownerEmail: row.owner_email, // only present when the query joined users
    allowNegative: row.allow_negative,
  };
}

module.exports = { toAdminAccountDTO };
