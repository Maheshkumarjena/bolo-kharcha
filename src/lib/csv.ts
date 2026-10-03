/**
 * Sanitize cell values to prevent CSV formula injection.
 * Prefix cells starting with =, +, -, or @ with a single quote.
 */
export function sanitizeCsvCell(value: any): string {
  if (value === null || value === undefined) return '""';
  let str = String(value).trim();

  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }

  // Escape double quotes inside string
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function generateTransactionsCsv(transactions: any[]): string {
  const headers = [
    'Date (IST)',
    'Type',
    'Amount (INR)',
    'Category',
    'Subcategory',
    'Description',
    'Merchant',
    'Payment Method',
    'Source',
  ];

  const rows = transactions.map((t) => [
    t.occurred_on,
    t.type,
    t.amount,
    t.category?.name || 'Uncategorized',
    t.subcategory?.name || '',
    t.description || '',
    t.merchant || '',
    t.payment_method || '',
    t.source,
  ]);

  const headerRow = headers.map(sanitizeCsvCell).join(',');
  const dataRows = rows.map((row) => row.map(sanitizeCsvCell).join(',')).join('\n');

  return `${headerRow}\n${dataRows}`;
}
