const {formatINR} = require('../../utils/money');

function toAccountDTO(row) {
  return {
    id: row.id,
    accountNumber: row.account_number,
    currency: row.currency,
    status: row.status,
    balance: row.balance,
    balanceFormatted: formatINR(row.balance),
    createdAt: row.created_at,
  };
}

module.exports = { toAccountDTO };