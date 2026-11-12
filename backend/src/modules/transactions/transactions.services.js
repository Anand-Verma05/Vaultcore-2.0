
const { createHash } = require('node:crypto');

const transactionsRepo = require('./transactions.repository');
const accountsRepo = require('../accounts/accounts.repository');
const { withTransaction } = require('../../db/transaction');
const { toTransactionDTO } = require('./transactions.dto');
const AppError = require('../../utils/AppError');

// Creates a fingerprint of the request.
// Same key + same request = replay.
// Same key + different request = reject.
function createRequestHash({
  type,
  fromAccountId,
  toAccountId,
  amount,
  description,
}) {
  const payload = JSON.stringify({
    type,
    fromAccountId,
    toAccountId,
    amount,
    description: description ?? null,
  });

  return createHash('sha256').update(payload).digest('hex');
}

// Core engine.
// The caller must provide an active PostgreSQL transaction client.
async function executeTransfer(
  client,
  {
    userId,
    idempotencyKey,
    type,
    fromAccountId,
    toAccountId,
    amount,
    description,
    enforceOwnership = true,
  }
) {
  if (fromAccountId === toAccountId) {
    throw new AppError(400, 'SAME_ACCOUNT', 'Cannot transfer to the same account');
  }

  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new AppError(400, 'INVALID_AMOUNT', 'Amount must be a positive safe integer');
  }

  const requestHash = createRequestHash({
    type,
    fromAccountId,
    toAccountId,
    amount,
    description,
  });

  // STEP 1: Claim the idempotency key.
  const newTransaction = await transactionsRepo.claim(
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
    client
  );

  // No row returned means this key already exists.
  if (!newTransaction) {
    const existingTransaction = await transactionsRepo.findByKey(
      userId,
      idempotencyKey,
      client
    );

    if (!existingTransaction) {
      throw new Error('Idempotency conflict occurred but transaction was not found');
    }

    // Never replay a different request under the same key.
    if (existingTransaction.request_hash !== requestHash) {
      throw new AppError(
        422,
        'IDEMPOTENCY_KEY_REUSED',
        'This idempotency key was already used for a different request'
      );
    }

    return {
      transaction: toTransactionDTO(existingTransaction),
      replayed: true,
    };
  }

  // STEP 2: Lock both accounts in a consistent order.
  const lockedAccounts = await transactionsRepo.lockAccounts(
    [fromAccountId, toAccountId],
    client
  );

  const accountsById = new Map(
    lockedAccounts.map((account) => [account.id, account])
  );

  const fromAccount = accountsById.get(fromAccountId);
  const toAccount = accountsById.get(toAccountId);

  // A business-rule failure is recorded, not thrown.
  async function fail(reason) {
    const failedTransaction = await transactionsRepo.markFailed(
      newTransaction.id,
      reason,
      client
    );

    return {
      transaction: toTransactionDTO(failedTransaction),
      replayed: false,
    };
  }

  if (!fromAccount || !toAccount) {
    return fail('ACCOUNT_NOT_FOUND');
  }

  // STEP 3: Validate while holding the account locks.
  if (enforceOwnership && fromAccount.user_id !== userId) {
    return fail('ACCOUNT_NOT_OWNED');
  }

  if (fromAccount.status !== 'ACTIVE') {
    return fail('SOURCE_ACCOUNT_NOT_ACTIVE');
  }

  if (toAccount.status !== 'ACTIVE') {
    return fail('DESTINATION_ACCOUNT_NOT_ACTIVE');
  }

  if (fromAccount.currency !== toAccount.currency) {
    return fail('CURRENCY_MISMATCH');
  }

  if (
    !fromAccount.allow_negative &&
    Number(fromAccount.balance) < amount
  ) {
    return fail('INSUFFICIENT_FUNDS');
  }

  // STEP 4: Move money.
  // Both updates use the same transaction client.
  const fromBalanceAfter = await transactionsRepo.adjustBalance(
    fromAccountId,
    -amount,
    client
  );

  const toBalanceAfter = await transactionsRepo.adjustBalance(
    toAccountId,
    amount,
    client
  );

  // Record the debit and credit together.
  await transactionsRepo.insertLedgerPair(
    {
      transactionId: newTransaction.id,
      fromId: fromAccountId,
      toId: toAccountId,
      amount,
      fromBalanceAfter,
      toBalanceAfter,
    },
    client
  );

  // STEP 5: Mark the transaction completed.
  const completedTransaction = await transactionsRepo.markCompleted(
    newTransaction.id,
    client
  );

  return {
    transaction: toTransactionDTO(completedTransaction),
    replayed: false,
  };
}

// Customer-facing wrapper.
async function transfer({
  userId,
  idempotencyKey,
  fromAccountId,
  toAccountNumber,
  amount,
  description,
}) {
  // Resolve the sender and recipient before starting the transaction.
  // These lookups are NOT trusted for balance/status decisions.
  const sender = await accountsRepo.findByIdForUser(
    fromAccountId,
    userId
  );

  if (!sender) {
    throw new AppError(
      404,
      'ACCOUNT_NOT_FOUND',
      'Source account not found'
    );
  }

  const recipient = await accountsRepo.findByAccountNumber(
    toAccountNumber
  );

  if (!recipient) {
    throw new AppError(
      404,
      'RECIPIENT_NOT_FOUND',
      'Recipient account not found'
    );
  }

  if (sender.id === recipient.id) {
    throw new AppError(
      400,
      'SAME_ACCOUNT',
      'Cannot transfer to the same account'
    );
  }

  // The engine owns the business transaction.
  return withTransaction((client) =>
    executeTransfer(client, {
      userId,
      idempotencyKey,
      type: 'TRANSFER',
      // Use the ids exactly as the database returned them (canonical lowercase),
      // not the user's spelling: "ABC..." and "abc..." are the same UUID, but
      // only the database form matches the keys of the locked-accounts Map.
      fromAccountId: sender.id,
      toAccountId: recipient.id,
      amount,
      description,
      enforceOwnership: true,
    })
  );
}

module.exports = {
  transfer,
  executeTransfer,
};
