import { LlmProvider, ParseOptions } from './types';
import { ParsedResultSchema, ParsedResult } from '../schemas';
import { buildParserSystemPrompt } from '../parser-prompt';

export class GeminiLlmProvider implements LlmProvider {
  name = 'gemini';
  get model() {
    const raw = process.env.GEMINI_LLM_MODEL || 'gemini-1.5-flash';
    return raw.replace(/-latest$/, '');
  }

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
    const candidateModels = Array.from(new Set([
      this.model,
      'gemini-1.5-flash',
      'gemini-2.0-flash',
      'gemini-2.0-flash-exp',
      'gemini-1.5-pro',
    ]));

    let lastError: Error | null = null;
    for (const modelName of candidateModels) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey.trim()}`;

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
          if (response.status === 404) {
            console.warn(`Gemini model '${modelName}' 404, trying next candidate...`);
            continue;
          }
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
      } catch (err: any) {
        lastError = err;
        if (err.message?.includes('404')) continue;
        throw err;
      }
    }

    throw lastError || new Error('All Gemini candidate models failed');
  }
}
