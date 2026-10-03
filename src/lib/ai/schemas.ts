import { z } from 'zod';

export const ParsedItemSchema = z.object({
  type: z.enum(['expense', 'income']),
  amount: z.number().positive(),
  category_slug: z.string(),
  subcategory_slug: z.string().nullable().optional(),
  description: z.string().max(80),
  merchant: z.string().nullable().optional(),
  payment_method: z.enum(['upi', 'cash', 'card', 'netbanking', 'other']).nullable().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  confidence: z.number().min(0).max(1),
});

export const ParsedResultSchema = z.object({
  items: z.array(ParsedItemSchema),
  needs_clarification: z.string().nullable().optional(),
});

export type ParsedItem = z.infer<typeof ParsedItemSchema>;
export type ParsedResult = z.infer<typeof ParsedResultSchema>;
