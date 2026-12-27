/**
 * Exact integer-paise financial utilities.
 * Never use floating-point arithmetic for monetary calculations.
 */

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrDetailedFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formats integer paise to Indian Rupee currency string (e.g., 199900 -> "₹1,999").
 * Shows decimals only when paise remainder is non-zero.
 */
export function formatINR(paise) {
  const safe = assertIntegerPaise(paise);
  const hasRemainder = safe % 100 !== 0;
  const rupees = safe / 100;
  return hasRemainder ? inrDetailedFormatter.format(rupees) : inrFormatter.format(rupees);
}

/**
 * Converts a rupee string or number entered by an admin into integer paise.
 * Throws if invalid or negative.
 */
export function rupeesToPaise(input) {
  const cleaned = String(input ?? '')
    .trim()
    .replace(/[₹,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    throw new Error('Enter a valid non-negative rupee amount (up to 2 decimal places).');
  }
  const [whole, frac = ''] = cleaned.split('.');
  const paddedFrac = (frac + '00').slice(0, 2);
  return Number(whole) * 100 + Number(paddedFrac);
}

export function paiseToRupeeInput(paise) {
  const safe = assertIntegerPaise(paise);
  if (safe % 100 === 0) return String(safe / 100);
  return (safe / 100).toFixed(2);
}

export function assertIntegerPaise(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value)) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) {
      throw new Error(`Expected integer paise amount, received: ${String(value)}`);
    }
    return parsed;
  }
  return value;
}

export function sumPaise(amounts = []) {
  return amounts.reduce((total, amt) => total + assertIntegerPaise(amt), 0);
}
