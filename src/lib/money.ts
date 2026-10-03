/**
 * Format currency to Indian Rupees (INR) with lakhs & crores grouping.
 * Example: 125000 -> ₹1,25,000
 */
export function formatINR(amount: number, showSymbol: boolean = true): string {
  const rounded = Math.round(amount * 100) / 100;
  const isNegative = rounded < 0;
  const absVal = Math.abs(rounded);

  const parts = absVal.toFixed(2).split('.');
  let integerPart = parts[0];
  const decimalPart = parts[1] === '00' ? '' : `.${parts[1]}`;

  // Indian numbering system: 3 digits rightmost, then groups of 2
  if (integerPart.length > 3) {
    const lastThree = integerPart.substring(integerPart.length - 3);
    const otherNumbers = integerPart.substring(0, integerPart.length - 3);
    integerPart = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + lastThree;
  }

  const prefix = isNegative ? '-' : '';
  const symbol = showSymbol ? '₹' : '';
  return `${prefix}${symbol}${integerPart}${decimalPart}`;
}

export function parseSpokenAmount(val: string): number | null {
  const cleaned = val.replace(/[^0-9.]/g, '');
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? null : parsed;
}
