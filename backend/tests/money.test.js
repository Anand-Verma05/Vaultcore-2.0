// Unit tests: pure functions only. No database, no server.
const { toPaise, formatINR, amountSchema, MAX_TRANSFER_PAISE } = require('../src/utils/money');

describe('toPaise', () => {
  test.each([
    ['150.75', 15075],
    ['150.5', 15050], // one decimal digit means tens of paise
    ['150', 15000],
    ['0.29', 29], // the classic float trap: 0.29 * 100 = 28.999999999999996
    ['0.05', 5],
    ['0', 0],
    ['100000', 10_000_000],
  ])('toPaise(%p) === %p', (input, expected) => {
    expect(toPaise(input)).toBe(expected);
  });

  test.each([
    ['1.234'], // more than 2 decimals
    ['-5'], // negative
    ['abc'],
    [''],
    ['1.'], // dot with no digits
    ['.5'], // no leading digit
    ['1,000'], // grouping commas are display-only
    [' 10'], // no whitespace
  ])('toPaise(%p) throws', (input) => {
    expect(() => toPaise(input)).toThrow();
  });

  test('rejects non-strings (numbers must not sneak in as floats)', () => {
    expect(() => toPaise(150.75)).toThrow();
    expect(() => toPaise(null)).toThrow();
  });
});

describe('formatINR', () => {
  test('uses Indian digit grouping (lakhs)', () => {
    expect(formatINR(15000075)).toBe('₹1,50,000.75');
  });

  test('zero', () => {
    expect(formatINR(0)).toBe('₹0.00');
  });

  test('crores', () => {
    expect(formatINR(1_000_000_000)).toBe('₹1,00,00,000.00');
  });
});

describe('amountSchema', () => {
  test.each([[1], [500], [MAX_TRANSFER_PAISE]])('accepts %p', (value) => {
    expect(amountSchema.safeParse(value).success).toBe(true);
  });

  test.each([
    [0],
    [-5],
    [10.5], // fractions of a paisa
    ['500'], // strings are rejected, not coerced
    [MAX_TRANSFER_PAISE + 1],
    [null],
    [undefined],
    [NaN],
    [Infinity],
  ])('rejects %p', (value) => {
    expect(amountSchema.safeParse(value).success).toBe(false);
  });
});
