import { describe, it, expect } from 'vitest';
import { buildParserSystemPrompt } from '../src/lib/ai/parser-prompt';
import { postProcessParsedResult } from '../src/lib/ai/postprocess';
import { MockLlmProvider } from '../src/lib/ai/providers/mock-llm';
import { getTodayIST, getWeekdayIST } from '../src/lib/dates';
import { hasExpenseIntent } from '../src/lib/ai/expense-intent';

describe('Phase 3 - Voice Core Parsing & Acceptance Tests', () => {
  const todayIST = getTodayIST();
  const weekdayIST = getWeekdayIST();

  const mockCategories = [
    { id: 'cat-1', slug: 'food', parent_id: null, kind: 'expense' as const },
    { id: 'subcat-1', slug: 'breakfast', parent_id: 'cat-1', kind: 'expense' as const },
    { id: 'subcat-2', slug: 'tea-coffee', parent_id: 'cat-1', kind: 'expense' as const },
    { id: 'cat-2', slug: 'transport', parent_id: null, kind: 'expense' as const },
    { id: 'subcat-3', slug: 'auto-rickshaw', parent_id: 'cat-2', kind: 'expense' as const },
  ];

  it('MUST-PASS Acceptance Test (Rule #7): "aaj 40 ka breakfast lia or 15 ka chai"', async () => {
    const mockLlm = new MockLlmProvider();
    const result = await mockLlm.parseExpenses({
      transcript: 'aaj 40 ka breakfast lia or 15 ka chai',
      categoriesFormatted: '- food: Food & Dining [subcategories: breakfast, tea-coffee]',
      allowedCategories: mockCategories,
      todayIST,
      weekdayIST,
    });

    const processed = postProcessParsedResult(result.parsed, mockCategories, todayIST);

    expect(processed.items.length).toBe(2);

    const breakfastItem = processed.items[0];
    expect(breakfastItem.amount).toBe(40);
    expect(breakfastItem.category_slug).toBe('food');
    expect(breakfastItem.subcategory_slug).toBe('breakfast');
    expect(breakfastItem.date).toBe(todayIST);

    const chaiItem = processed.items[1];
    expect(chaiItem.amount).toBe(15);
    expect(chaiItem.category_slug).toBe('food');
    expect(chaiItem.subcategory_slug).toBe('tea-coffee');
    expect(chaiItem.date).toBe(todayIST);
  });

  it('should build parser system prompt with injected IST date and categories', () => {
    const prompt = buildParserSystemPrompt({
      todayIST: '2026-10-03',
      weekdayIST: 'Saturday',
      categoryListFormatted: '- food: Food & Dining\n- transport: Transport',
    });

    expect(prompt).toContain('Today\'s date (IST): 2026-10-03 (Saturday)');
    expect(prompt).toContain('- food: Food & Dining');
    expect(prompt).toContain('RULES');
  });

  it('should clamp future dates to today in post-processor', () => {
    const rawResult = {
      items: [
        {
          type: 'expense' as const,
          amount: 500,
          category_slug: 'food',
          subcategory_slug: null,
          description: 'Dinner',
          date: '2099-12-31', // Future date
          confidence: 0.95,
        },
      ],
    };

    const processed = postProcessParsedResult(rawResult, mockCategories, todayIST);
    expect(processed.items[0].date).toBe(todayIST);
  });

  it('should discard unrelated speech without asking for clarification', async () => {
    expect(hasExpenseIntent('Who is Narendra Modi and who is Amit Sahar?')).toBe(false);
    expect(hasExpenseIntent('auto me baitha hu')).toBe(false);

    const mockLlm = new MockLlmProvider();
    const result = await mockLlm.parseExpenses({
      transcript: 'Who is Narendra Modi and who is Amit Sahar?',
      categoriesFormatted: '- food: Food & Dining',
      allowedCategories: mockCategories,
      todayIST,
      weekdayIST,
    });

    expect(result.parsed.items).toHaveLength(0);
    expect(result.parsed.needs_clarification).toBeNull();
  });

  it('should still ask clarification for incomplete expense-like speech', async () => {
    const mockLlm = new MockLlmProvider();
    const result = await mockLlm.parseExpenses({
      transcript: 'aaj 40 rupees kharch ho gaye',
      categoriesFormatted: '- food: Food & Dining',
      allowedCategories: mockCategories,
      todayIST,
      weekdayIST,
    });

    expect(result.parsed.items).toHaveLength(0);
    expect(result.parsed.needs_clarification).toBeTruthy();
  });
});
