// Admin rules for account status changes. No req/res in here.
const AppError = require('../../utils/AppError');
const { withTransaction } = require('../../db/transaction');
const adminRepo = require('./admin.repository');
const { toAdminAccountDTO } = require('./admin.dto');

// The whole state machine, as data. CLOSED is final.
const ALLOWED_TRANSITIONS = {
  ACTIVE: ['FROZEN', 'CLOSED'],
  FROZEN: ['ACTIVE', 'CLOSED'],
  CLOSED: [],
};

async function changeAccountStatus(adminId, accountId, { status, reason }) {
  return withTransaction(async (client) => {
    // 1. Lock the account. A transfer (Step 14) locks the same row, so a close
    //    and a transfer can never interleave: one waits for the other.
    const account = await adminRepo.findAccountByIdForUpdate(accountId, client);
    if (!account) {
      throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Account not found');
    }

    // 2. Freezing the SYSTEM account would stop every deposit in the bank.
    if (account.allow_negative) {
      throw new AppError(422, 'SYSTEM_ACCOUNT', 'The system account cannot be changed');
    }

    // 3. Nothing to do.
    if (status === account.status) {
      throw new AppError(409, 'NO_CHANGE', `Account is already ${status}`);
    }

    // 4. The state machine.
    if (!ALLOWED_TRANSITIONS[account.status].includes(status)) {
      throw new AppError(422, 'INVALID_TRANSITION', `Cannot change ${account.status} to ${status}`);
    }

    // 5. Money can't disappear: it must be withdrawn before closing.
    if (status === 'CLOSED' && account.balance !== 0) {
      throw new AppError(422, 'BALANCE_NOT_ZERO', 'Account balance must be zero before closing', [
        { balance: account.balance },
      ]);
    }

    // 6. Change + record, in ONE transaction: never one without the other.
    const updated = await adminRepo.updateAccountStatus(accountId, status, client);
    await adminRepo.insertStatusChange(
      { accountId, changedBy: adminId, fromStatus: account.status, toStatus: status, reason },
      client
    );

    return toAdminAccountDTO(updated);
  });
}

async function searchAccounts(filters) {
  const rows = await adminRepo.searchAccounts(filters);
  return rows.map(toAdminAccountDTO);
}

module.exports = { ALLOWED_TRANSITIONS, changeAccountStatus, searchAccounts };
