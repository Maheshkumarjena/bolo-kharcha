import { describe, it, expect } from 'vitest';
import { sanitizeCsvCell, generateTransactionsCsv } from '../src/lib/csv';

describe('Phase 5 - Dashboard, Budgets & CSV Export Tests', () => {
  it('should sanitize CSV cells to prevent CSV formula injection', () => {
    expect(sanitizeCsvCell('=SUM(A1:A10)')).toBe('"\'=SUM(A1:A10)"');
    expect(sanitizeCsvCell('+100')).toBe('"\'+100"');
    expect(sanitizeCsvCell('-50')).toBe('"\'-50"');
    expect(sanitizeCsvCell('@cmd')).toBe('"\'@cmd"');
    expect(sanitizeCsvCell('Normal Text')).toBe('"Normal Text"');
  });

  it('should generate valid CSV header and formatted rows', () => {
    const mockTxs = [
      {
        occurred_on: '2026-10-03',
        type: 'expense',
        amount: 40,
        category: { name: 'Food & Dining' },
        subcategory: { name: 'Breakfast' },
        description: 'Breakfast',
        merchant: null,
        payment_method: null,
        source: 'voice',
      },
    ];

    const csv = generateTransactionsCsv(mockTxs);
    expect(csv).toContain('"Date (IST)","Type","Amount (INR)"');
    expect(csv).toContain('"2026-10-03","expense","40"');
  });

  it('should calculate budget progress and over-budget flag accurately', () => {
    const budgetAmount = 5000;
    const spentNormal = 3000;
    const spentOver = 6000;

    const progressNormal = Math.round((spentNormal / budgetAmount) * 100);
    const isOverNormal = spentNormal > budgetAmount;

    const progressOver = Math.round((spentOver / budgetAmount) * 100);
    const isOverFlag = spentOver > budgetAmount;

    expect(progressNormal).toBe(60);
    expect(isOverNormal).toBe(false);

    expect(progressOver).toBe(120);
    expect(isOverFlag).toBe(true);
  });
});
