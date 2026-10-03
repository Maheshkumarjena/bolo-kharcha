import { LlmProvider, ParseOptions } from './types';
import { ParsedResultSchema, ParsedResult } from '../schemas';
import { buildParserSystemPrompt } from '../parser-prompt';

export class GroqLlmProvider implements LlmProvider {
  name = 'groq';
  model = process.env.GROQ_LLM_MODEL || 'llama-3.3-70b-versatile';

  async parseExpenses(opts: ParseOptions): Promise<{ parsed: ParsedResult; ms: number }> {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new Error('GROQ_API_KEY environment variable is not configured');
    }

    const systemPrompt = buildParserSystemPrompt({
      todayIST: opts.todayIST,
      weekdayIST: opts.weekdayIST,
      categoryListFormatted: opts.categoriesFormatted,
    });

    const startTime = Date.now();
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: opts.transcript },
        ],
        temperature: 0.0,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Groq LLM error (${response.status}): ${errText}`);
    }

    const data = await response.json();
    const ms = Date.now() - startTime;
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error('Groq LLM returned empty response content');
    }

    const json = JSON.parse(content);
    const parsed = ParsedResultSchema.parse(json);
    return { parsed, ms };
  }
}
