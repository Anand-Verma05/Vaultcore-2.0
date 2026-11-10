// Creates the users and account the bank needs before anyone signs up:
//   - the SYSTEM user + SYSTEM account (allow_negative) that deposits come from
//   - the first ADMIN user
// Safe to run any number of times: existing rows are left untouched.
const env = require('../src/config/env'); // loads + validates .env first
const pool = require('../src/db/pool'); // pool.js exports the pool itself, not { pool }
const bcrypt = require('bcryptjs');

const SYSTEM_EMAIL = 'system@vaultcore.local';

async function seed() {
  // 1. Check the admin settings before touching the database
  const missing = ['SEED_ADMIN_EMAIL', 'SEED_ADMIN_NAME', 'SEED_ADMIN_PASSWORD'].filter((key) => !env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing environment variables for seeding: ${missing.join(', ')}`);
  }
  if (env.SEED_ADMIN_PASSWORD.length < 8) {
    throw new Error('SEED_ADMIN_PASSWORD must be at least 8 characters');
  }

  const adminEmail = env.SEED_ADMIN_EMAIL.trim().toLowerCase(); // users.email has CHECK (email = lower(email))
  const adminHash = await bcrypt.hash(env.SEED_ADMIN_PASSWORD, 12); // hash before BEGIN: keep the transaction short

  // 2. One client = one connection = one transaction
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 3. SYSTEM user. '!' is not a valid bcrypt hash, so no password can ever match it.
    await client.query(
      `INSERT INTO users (email, name, password_hash, role)
       VALUES ($1, $2, '!', 'SYSTEM')
       ON CONFLICT (email) DO NOTHING`,
      [SYSTEM_EMAIL, 'VaultCore System']
    );

    // 4. SYSTEM account, only if the SYSTEM user doesn't have one yet
    await client.query(
      `INSERT INTO accounts (user_id, allow_negative)
       SELECT users.id, true
       FROM users
       WHERE users.email = $1
         AND users.role = 'SYSTEM'
         AND NOT EXISTS (SELECT 1 FROM accounts WHERE accounts.user_id = users.id)`,
      [SYSTEM_EMAIL]
    );

    // 5. ADMIN user (admins don't need a bank account)
    await client.query(
      `INSERT INTO users (email, name, password_hash, role)
       VALUES ($1, $2, $3, 'ADMIN')
       ON CONFLICT (email) DO NOTHING`,
      [adminEmail, env.SEED_ADMIN_NAME.trim(), adminHash]
    );

    await client.query('COMMIT');

    // 6. Summary
    const system = await client.query(
      `SELECT a.account_number, a.id, a.balance, a.allow_negative
       FROM accounts a JOIN users u ON u.id = a.user_id
       WHERE u.email = $1`,
      [SYSTEM_EMAIL]
    );
    const admin = await client.query('SELECT email, name, role FROM users WHERE email = $1', [adminEmail]);

    console.log('\n========== VAULTCORE SEED SUMMARY ==========');
    console.log('\nSYSTEM ACCOUNT:');
    console.table(system.rows);
    console.log('\nADMIN USER:');
    console.table(admin.rows);
    if (admin.rows[0] && admin.rows[0].role !== 'ADMIN') {
      console.warn(`WARNING: ${adminEmail} already exists with role ${admin.rows[0].role}, not ADMIN.`);
    }
    console.log('\nSeeding completed successfully.');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

seed()
  .catch((err) => {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1; // let finally run; process.exit() would skip pool.end()
  })
  .finally(() => pool.end());
