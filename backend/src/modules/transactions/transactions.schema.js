const { z } = require('zod');
const { amountSchema } = require('../../utils/money');

const transferBody = z.strictObject({
  fromAccountId: z.uuid(),
  // People type account numbers in any case and with spaces around them.
  toAccountNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^VC\d{9,15}$/, 'Account number looks like VC100000000001'),
  amount: amountSchema, // integer paise, 1 .. Rs 1,00,000
  description: z.string().trim().max(140).optional(),
});

// Plain z.object (NOT strict): a request carries many other headers.
// Header names arrive lowercased in Node.
const transferHeaders = z.object({
  'idempotency-key': z
    .string({ error: 'Idempotency-Key header is required' })
    .trim()
    .min(8, 'Idempotency-Key must be at least 8 characters')
    .max(100)
    .regex(/^[A-Za-z0-9_-]+$/, 'Idempotency-Key may contain only letters, digits, - and _'),
});

module.exports = { transferBody, transferHeaders };
