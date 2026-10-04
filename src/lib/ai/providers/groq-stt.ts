import { SttProvider, SttOptions } from './types';

export class GroqSttProvider implements SttProvider {
  name = 'groq';

  async transcribe(audioBlob: Blob, opts?: SttOptions): Promise<{ text: string; ms: number }> {
    const apiKey = process.env.GROQ_API_KEY;
    const model = process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo';

    if (!apiKey) {
      throw new Error('GROQ_API_KEY environment variable is not configured');
    }

    const startTime = Date.now();
    const arrayBuffer = await audioBlob.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Detect actual MIME type and matching file extension
    const rawType = audioBlob.type || 'audio/webm';
    const mimeType = rawType.split(';')[0].trim() || 'audio/webm';

    let ext = 'webm';
    if (mimeType.includes('mp4') || mimeType.includes('m4a')) ext = 'm4a';
    else if (mimeType.includes('wav')) ext = 'wav';
    else if (mimeType.includes('ogg')) ext = 'ogg';

    const filename = `audio.${ext}`;

    const fileObj = typeof File !== 'undefined'
      ? new File([buffer], filename, { type: mimeType })
      : new Blob([buffer], { type: mimeType });

    const formData = new FormData();
    formData.append('file', fileObj, filename);
    formData.append('model', model);
    if (opts?.languageHint) formData.append('language', opts.languageHint);
    if (opts?.prompt) formData.append('prompt', opts.prompt);

    const response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Groq STT error (${response.status}): ${errText}`);
    }

    const data = await response.json();
    const ms = Date.now() - startTime;
    return { text: data.text || '', ms };
  }
}
