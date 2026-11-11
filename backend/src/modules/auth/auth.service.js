// Auth rules: hashing, duplicate emails, lockout, tokens. No req/res in here.
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const AppError = require('../../utils/AppError');
const { withTransaction } = require('../../db/transaction');
const usersRepo = require('../users/users.repository');
const refreshRepo = require('./refreshTokens.repository');
const { toUserDTO } = require('../users/users.dto');
const tokens = require('../../utils/tokens');

const BCRYPT_COST = 12; // about 250 ms per hash: slow on purpose

// Compared against when the email doesn't exist, so a wrong email takes as
// long as a wrong password. Otherwise response times reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_COST);

const invalidCredentials = () => new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
const invalidRefresh = () => new AppError(401, 'INVALID_REFRESH_TOKEN', 'Session is invalid, please log in again');

const isLocked = (user) => user.locked_until && new Date(user.locked_until) > new Date();

// ---------------------------------------------------------------- register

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

// ---------------------------------------------------------------- tokens

// Creates a new refresh token row (hash only) and a matching access token.
// familyId: a new one per login; the same one is passed on at every refresh.
async function issueTokens(user, familyId, db) {
  const refreshToken = tokens.generateRefreshToken();
  await refreshRepo.insert(
    {
      userId: user.id,
      tokenHash: tokens.hashToken(refreshToken),
      familyId,
      expiresAt: new Date(Date.now() + tokens.REFRESH_TOKEN_TTL_MS),
    },
    db
  );
  return { accessToken: tokens.signAccessToken(user), refreshToken };
}

// ---------------------------------------------------------------- login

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
  if (isLocked(user)) {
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

  // 6. Every login starts a NEW token family.
  const issued = await issueTokens(user, crypto.randomUUID());
  return { user: toUserDTO(user), ...issued };
}

// ---------------------------------------------------------------- refresh

async function refresh(rawToken) {
  if (!rawToken) throw invalidRefresh();

  const outcome = await withTransaction(async (client) => {
    const row = await refreshRepo.findByHashForUpdate(tokens.hashToken(rawToken), client);
    if (!row) return { error: 'INVALID' };

    // Reuse of an already-rotated token = it was stolen (or a stolen copy was used).
    // Kill the whole family. RETURN instead of throw: a throw here would ROLLBACK
    // and undo this revocation, leaving the attacker's token alive.
    if (row.revoked_at) {
      await refreshRepo.revokeFamily(row.family_id, client);
      return { error: 'REUSED' };
    }

    if (new Date(row.expires_at) <= new Date()) return { error: 'EXPIRED' };

    const user = await usersRepo.findById(row.user_id, client);
    if (!user || user.role === 'SYSTEM' || isLocked(user)) return { error: 'INVALID' };

    // Rotation: the old token dies, a new one is born in the SAME family.
    await refreshRepo.revoke(row.id, client);
    return await issueTokens(user, row.family_id, client);
  });

  // The transaction has committed; now it is safe to report errors.
  if (outcome.error === 'EXPIRED') {
    throw new AppError(401, 'REFRESH_TOKEN_EXPIRED', 'Session expired, please log in again');
  }
  if (outcome.error) throw invalidRefresh();
  return outcome; // { accessToken, refreshToken }
}

// ---------------------------------------------------------------- logout

// Idempotent: logging out twice, or with no cookie, is not an error.
async function logout(rawToken) {
  if (rawToken) await refreshRepo.revokeByHash(tokens.hashToken(rawToken));
}

// ---------------------------------------------------------------- me

async function getMe(userId) {
  const user = await usersRepo.findById(userId);
  if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'User no longer exists');
  return toUserDTO(user);
}

module.exports = { register, login, refresh, logout, getMe };
