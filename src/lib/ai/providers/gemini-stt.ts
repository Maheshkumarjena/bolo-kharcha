import { SttProvider, SttOptions } from './types';

export class GeminiSttProvider implements SttProvider {
  name = 'gemini';

  async transcribe(audioBlob: Blob, opts?: SttOptions): Promise<{ text: string; ms: number }> {
    const apiKey = process.env.GEMINI_API_KEY;
    let model = (process.env.GEMINI_LLM_MODEL || 'gemini-1.5-flash').replace(/-latest$/, '');

    if (!apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is not configured in .env.local');
    }

    const startTime = Date.now();
    const arrayBuffer = await audioBlob.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString('base64');
    const mimeType = audioBlob.type && audioBlob.type.includes('webm') ? 'audio/webm' : 'audio/mp4';

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey.trim()}`;

    const promptText =
      opts?.prompt ||
      'Transcribe this spoken Indian Hinglish audio accurately into text. Output ONLY the raw spoken transcript. Do not add markdown, quotes or prose.';

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                inline_data: {
                  mime_type: mimeType,
                  data: base64Data,
                },
              },
              {
                text: promptText,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.0,
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gemini STT error (${response.status}): ${errText}`);
    }

    const data = await response.json();
    const ms = Date.now() - startTime;
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';

    return { text, ms };
  }
}
