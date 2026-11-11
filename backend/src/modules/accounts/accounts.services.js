// Account rules: the open-account limit and ownership. No req/res in here.
const accountsRepo = require('./accounts.repository');
const usersRepo = require('../users/users.repository');
const { toAccountDTO } = require('./accounts.dto');
const AppError = require('../../utils/AppError');
const { withTransaction } = require('../../db/transaction'); // exported as { withTransaction }

const MAX_OPEN_ACCOUNTS = 3;

async function openAccount(userId) {
  return withTransaction(async (client) => {
    // 1. Lock the user's row (the "parent" of their accounts). Parallel
    //    requests for the same user now queue here one at a time, so each
    //    one sees the true count. Without it, 5 parallel requests could all
    //    read "2 accounts" and all insert.
    const user = await usersRepo.findByIdForUpdate(userId, client);
    if (!user) {
      throw new AppError(401, 'UNAUTHENTICATED', 'User no longer exists');
    }

    // 2. Count under the lock.
    const count = await accountsRepo.countOpenByUser(userId, client);
    if (count >= MAX_OPEN_ACCOUNTS) {
      throw new AppError(422, 'ACCOUNT_LIMIT', `You can have at most ${MAX_OPEN_ACCOUNTS} open accounts`);
    }

    // 3. Create.
    const account = await accountsRepo.create(userId, client);
    return toAccountDTO(account);
  });
}

async function listMyAccounts(userId) {
  const accounts = await accountsRepo.listByUser(userId);
  return accounts.map(toAccountDTO);
}

// 404 (not 403) when the account is someone else's: a 403 would confirm it exists.
async function getMyAccount(userId, accountId) {
  const account = await accountsRepo.findByIdForUser(accountId, userId);
  if (!account) {
    throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Account not found');
  }
  return toAccountDTO(account);
}

module.exports = { MAX_OPEN_ACCOUNTS, openAccount, listMyAccounts, getMyAccount };
