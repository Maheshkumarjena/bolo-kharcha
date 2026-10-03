import { LlmProvider, ParseOptions } from './types';
import { ParsedResultSchema, ParsedResult } from '../schemas';
import { buildParserSystemPrompt } from '../parser-prompt';

export class GeminiLlmProvider implements LlmProvider {
  name = 'gemini';
  model = process.env.GEMINI_LLM_MODEL || 'gemini-1.5-flash';

  async parseExpenses(opts: ParseOptions): Promise<{ parsed: ParsedResult; ms: number }> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is not configured');
    }

    const systemPrompt = buildParserSystemPrompt({
      todayIST: opts.todayIST,
      weekdayIST: opts.weekdayIST,
      categoryListFormatted: opts.categoriesFormatted,
    });

    const startTime = Date.now();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: [
          {
            parts: [{ text: opts.transcript }],
          },
        ],
        generationConfig: {
          temperature: 0.0,
          response_mime_type: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gemini LLM error (${response.status}): ${errText}`);
    }

    const data = await response.json();
    const ms = Date.now() - startTime;
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      throw new Error('Gemini LLM returned empty text candidate');
    }

    const json = JSON.parse(text);
    const parsed = ParsedResultSchema.parse(json);
    return { parsed, ms };
  }
}
