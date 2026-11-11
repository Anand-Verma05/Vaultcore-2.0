const { z } = require('zod');

// Clean first (trim + lowercase), then validate the cleaned value.
const email = z.string().trim().toLowerCase().pipe(z.email('Invalid email address').max(254));

// strictObject: unknown fields (e.g. "role": "ADMIN") are rejected, not silently dropped.
const registerSchema = z.strictObject({
  email,
  name: z.string().trim().min(1, 'Name is required').max(80),
  // bcrypt ignores everything after 72 bytes, so longer passwords only LOOK stronger.
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
});

// No 8-character minimum at login: if the rule changes later, old accounts must still log in.
const loginSchema = z.strictObject({
  email,
  password: z.string().min(1, 'Password is required').max(72),
});

module.exports = { registerSchema, loginSchema };
