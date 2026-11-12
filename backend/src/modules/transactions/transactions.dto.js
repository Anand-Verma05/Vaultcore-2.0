const {formatINR}=require('../../utils/money');


function toTransactionDTO(row) {
  return {
    id: row.id,
    type: row.type,
    status: row.status,
    fromAccountId: row.from_account_id,
    toAccountId: row.to_account_id,
    amount: row.amount,
    amountFormatted: formatINR(row.amount),
    currency: row.currency,
    description: row.description,
    failureReason: row.failure_reason,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

module.exports = { toTransactionDTO };