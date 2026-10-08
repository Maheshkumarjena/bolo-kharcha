import { describe, it, expect } from 'vitest';
import { CreateTransactionSchema, UpdateTransactionSchema, TransactionFilterSchema } from '../src/lib/schemas/transaction';
import { formatINR } from '../src/lib/money';
import { findBestCategoryMatch } from '../src/lib/category-matcher';
import { DEFAULT_CATEGORIES } from '../src/lib/categories-default';

describe('Phase 2 - Transactions Validation & Utilities', () => {
  it('should validate a valid transaction input', () => {
    const validData = {
      type: 'expense',
      amount: 450,
      description: 'Groceries at DMart',
      payment_method: 'upi',
      occurred_on: '2026-10-03',
      source: 'manual',
    };

    const result = CreateTransactionSchema.safeParse(validData);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.amount).toBe(450);
      expect(result.data.type).toBe('expense');
    }
  });

  it('should reject invalid amount <= 0', () => {
    const invalidData = {
      type: 'expense',
      amount: -50,
      occurred_on: '2026-10-03',
    };

    const result = CreateTransactionSchema.safeParse(invalidData);
    expect(result.success).toBe(false);
  });

  it('should reject invalid date format', () => {
    const invalidData = {
      type: 'expense',
      amount: 100,
      occurred_on: '03-10-2026', // wrong format
    };

    const result = CreateTransactionSchema.safeParse(invalidData);
    expect(result.success).toBe(false);
  });

  it('should format INR currency with lakhs & crores correctly', () => {
    expect(formatINR(40)).toBe('₹40');
    expect(formatINR(125000)).toBe('₹1,25,000');
    expect(formatINR(2500000)).toBe('₹25,00,000');
  });

  it('should parse filter query parameters cleanly', () => {
    const rawFilter = {
      from: '2026-10-01',
      to: '2026-10-31',
      type: 'expense',
      payment: 'upi',
      q: 'chai',
      page: '2',
      limit: '10',
    };

    const result = TransactionFilterSchema.safeParse(rawFilter);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.page).toBe(2);
      expect(result.data.limit).toBe(10);
      expect(result.data.payment).toBe('upi');
    }
  });

  it('should infer a parent and subcategory for old uncategorized transactions', () => {
    const match = findBestCategoryMatch('chai aur breakfast upi', DEFAULT_CATEGORIES, 'expense');

    expect(match?.category.slug).toBe('food');
    expect(['tea-coffee', 'breakfast']).toContain(match?.subcategory?.slug);
  });

  it('should support fuzzy singular category wording during backfill', () => {
    const match = findBestCategoryMatch('cloth health care', DEFAULT_CATEGORIES, 'expense');

    expect(match?.category.slug).toBe('shopping');
    expect(match?.subcategory?.slug).toBe('clothes');
  });
});
