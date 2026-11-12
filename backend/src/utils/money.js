// Money helpers. Rule: money is ALWAYS an integer number of paise.
// Rs 150.75 is stored, sent and calculated as 15075.
const { z } = require('zod');

// Per-transfer limit: Rs 1,00,000. Caps the damage a stolen account can do.
const MAX_TRANSFER_PAISE = 10_000_000;

// For amounts in API request bodies. No z.coerce: JSON carries real numbers,
// so the string "500" is rejected rather than converted. Strict on purpose.
// .int() also rejects 10.5, NaN and Infinity.
const amountSchema = z
  .number({ error: 'Amount must be a number of paise' })
  .int('Amount must be a whole number of paise')
  .positive('Amount must be greater than zero')
  .max(MAX_TRANSFER_PAISE, `Amount cannot exceed ${MAX_TRANSFER_PAISE} paise (Rs 1,00,000)`);

// "150.75" -> 15075, using the string's digits only (never floats).
// parseFloat would fail here: 0.29 * 100 === 28.999999999999996 in JavaScript.
function toPaise(rupees) {
  // return Math.round(toPaiseExact(rupees));
  if (typeof rupees !== 'string' || !/^\d+(\.\d{1,2})?$/.test(rupees)) {
    throw new Error(`Invalid rupee amount: "${rupees}" (expected e.g. "150" or "150.75")`);
  }
  const [whole, fraction = ''] = rupees.split('.');
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, '0')); // "5" -> "50", "05" -> "05"
  if (!Number.isSafeInteger(paise)) {
    throw new Error(`Amount too large: "${rupees}"`);
  }
  return paise;
}

// Created once and reused (building a formatter on every call is slow).
const inrFormatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

// Paise (integer) -> "₹1,50,000.75". DISPLAY ONLY: the division is fine here
// because this string is never used in a calculation.
function formatINR(paise) {
  return inrFormatter.format(paise / 100);
}

module.exports = { MAX_TRANSFER_PAISE, amountSchema, toPaise, formatINR };
