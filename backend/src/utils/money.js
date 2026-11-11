// Created once and reused (building a formatter on every call is slow).
const inrFormatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

// Paise (integer) -> "₹1,50,000.75". DISPLAY ONLY: the division is fine here
// because this string is never used in a calculation.
function formatINR(paise) {
  return inrFormatter.format(paise / 100);
}

module.exports = { formatINR };