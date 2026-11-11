// Auth rules: hashing, duplicate emails, lockout. No req/res in here.
const bcrypt = require('bcryptjs');
const AppError = require('../../utils/AppError');
const usersRepo = require('../users/users.repository');
const { toUserDTO } = require('../users/users.dto');

const BCRYPT_COST = 12; // about 250 ms per hash: slow on purpose

// Compared against when the email doesn't exist, so a wrong email takes as
// long as a wrong password. Otherwise response times reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_COST);

const invalidCredentials = () => new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');

async function register({ email, name, password }) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  try {
    const row = await usersRepo.create({ email, name, passwordHash });
    return toUserDTO(row);
  } catch (err) {
    // Let the UNIQUE constraint decide. "Check first, then insert" has a race:
    // two sign-ups at the same moment could both pass the check.
    if (err.code === '23505' && err.constraint === 'users_email_key') {
      throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
    }
    throw err;
  }
}

async function login({ email, password }) {
  const user = await usersRepo.findByEmail(email);

  // 1. Unknown email: still spend the bcrypt time, then give the generic error.
  if (!user) {
    await bcrypt.compare(password, DUMMY_HASH);
    throw invalidCredentials();
  }

  // 2. The SYSTEM user can never log in (second layer after its '!' hash).
  if (user.role === 'SYSTEM') {
    await bcrypt.compare(password, DUMMY_HASH);
    throw invalidCredentials();
  }

  // 3. Locked? Check BEFORE the password, so guesses during the lock are not even evaluated.
  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    throw new AppError(423, 'ACCOUNT_LOCKED', 'Too many failed attempts. Try again later.', [
      { lockedUntil: user.locked_until },
    ]);
  }

  // 4. Wrong password: count it (locks after 5).
  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) {
    await usersRepo.recordFailedLogin(user.id);
    throw invalidCredentials();
  }

  // 5. Success: clear the counter only if there is something to clear.
  if (user.failed_logins > 0 || user.locked_until) {
    await usersRepo.resetFailedLogins(user.id);
  }

  return toUserDTO(user);
}

module.exports = { register, login };
