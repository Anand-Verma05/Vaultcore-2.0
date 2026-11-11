const { z } = require('zod');

const accountStatus = z.enum(['ACTIVE', 'FROZEN', 'CLOSED']);

const statusBody = z.strictObject({
  status: accountStatus,
  reason: z.string().trim().min(3, 'Reason must be at least 3 characters').max(200),
});

// Query parameters ALWAYS arrive as strings (?limit=20 -> "20"), so numbers need z.coerce.
const searchQuery = z.strictObject({
  status: accountStatus.optional(),
  email: z.string().trim().toLowerCase().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

module.exports = { statusBody, searchQuery };
