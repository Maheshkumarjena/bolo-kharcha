import { ParsedResult } from '../schemas';

export interface SttOptions {
  languageHint?: string;
  prompt?: string;
}

export interface SttProvider {
  name: string;
  transcribe(audioBlob: Blob, opts?: SttOptions): Promise<{ text: string; ms: number }>;
}

export interface ParseOptions {
  transcript: string;
  categoriesFormatted: string;
  allowedCategories: any[];
  todayIST: string;
  weekdayIST: string;
}

export interface LlmProvider {
  name: string;
  model: string;
  parseExpenses(opts: ParseOptions): Promise<{ parsed: ParsedResult; ms: number }>;
}
