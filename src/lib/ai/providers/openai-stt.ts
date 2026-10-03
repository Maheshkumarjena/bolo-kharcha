import { SttProvider, SttOptions } from './types';

export class OpenAiSttProvider implements SttProvider {
  name = 'openai';

  async transcribe(audioBlob: Blob, opts?: SttOptions): Promise<{ text: string; ms: number }> {
    const apiKey = process.env.OPENAI_API_KEY;
    const model = process.env.OPENAI_STT_MODEL || 'whisper-1';

    if (!apiKey) {
      throw new Error('OPENAI_API_KEY environment variable is not configured');
    }

    const startTime = Date.now();
    const arrayBuffer = await audioBlob.arrayBuffer();
    const mimeType = audioBlob.type || 'audio/webm';
    const extension = mimeType.includes('mp4') || mimeType.includes('m4a') ? 'm4a' : 'webm';

    const fileObj = new File([arrayBuffer], `speech.${extension}`, { type: mimeType });

    const formData = new FormData();
    formData.append('file', fileObj);
    formData.append('model', model);
    if (opts?.languageHint) formData.append('language', opts.languageHint);
    if (opts?.prompt) formData.append('prompt', opts.prompt);

    const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`OpenAI STT error (${response.status}): ${errText}`);
    }

    const data = await response.json();
    const ms = Date.now() - startTime;
    return { text: data.text || '', ms };
  }
}
