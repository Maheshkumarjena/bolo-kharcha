import { z } from 'zod';

export const TransactionTypeSchema = z.enum(['expense', 'income']);
export const PaymentMethodSchema = z.enum(['upi', 'cash', 'card', 'netbanking', 'other']).nullable().optional();
export const TransactionSourceSchema = z.enum(['voice', 'text', 'manual']);

const uuidPreprocessor = z.preprocess(
  (val) => (typeof val === 'string' && /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(val) ? val : null),
  z.string().uuid().nullable().optional()
);

export const CreateTransactionSchema = z.object({
  type: TransactionTypeSchema.default('expense'),
  amount: z.number().positive({ message: 'Amount must be greater than 0' }),
  category_id: uuidPreprocessor,
  subcategory_id: uuidPreprocessor,
  description: z.string().max(200).nullable().optional(),
  merchant: z.string().max(100).nullable().optional(),
  payment_method: PaymentMethodSchema,
  occurred_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date must be YYYY-MM-DD' }),
  source: TransactionSourceSchema.default('manual'),
  raw_transcript: z.string().nullable().optional(),
  confidence: z.number().min(0).max(1).nullable().optional(),
  voice_log_id: uuidPreprocessor,
});

export const BatchCreateTransactionSchema = z.array(CreateTransactionSchema);

export const UpdateTransactionSchema = CreateTransactionSchema.partial();

export const TransactionFilterSchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  category: z.string().optional(),
  type: TransactionTypeSchema.optional(),
  payment: PaymentMethodSchema.unwrap().unwrap().optional(),
  q: z.string().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export type CreateTransactionInput = z.infer<typeof CreateTransactionSchema>;
export type UpdateTransactionInput = z.infer<typeof UpdateTransactionSchema>;
export type TransactionFilterInput = z.infer<typeof TransactionFilterSchema>;
