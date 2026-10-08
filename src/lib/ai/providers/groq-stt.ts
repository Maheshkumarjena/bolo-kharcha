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

    // Normalize MIME type and extract correct file extension for Groq Whisper
    const rawType = (audioBlob.type || '').split(';')[0].trim().toLowerCase();
    
    let mimeType = 'audio/webm';
    let ext = 'webm';

    if (rawType.includes('mp4') || rawType.includes('m4a') || rawType.includes('aac') || rawType.includes('3gpp')) {
      mimeType = 'audio/mp4';
      ext = 'm4a';
    } else if (rawType.includes('wav') || rawType.includes('wave')) {
      mimeType = 'audio/wav';
      ext = 'wav';
    } else if (rawType.includes('ogg') || rawType.includes('opus')) {
      mimeType = 'audio/ogg';
      ext = 'ogg';
    } else if (rawType.includes('mp3') || rawType.includes('mpeg')) {
      mimeType = 'audio/mp3';
      ext = 'mp3';
    } else if (rawType.includes('webm')) {
      mimeType = 'audio/webm';
      ext = 'webm';
    } else {
      // Default to m4a if mimeType is unrecognised, since mobile Safari uses m4a/mp4
      mimeType = 'audio/mp4';
      ext = 'm4a';
    }

    const filename = `audio.${ext}`;
    const blob = new Blob([buffer], { type: mimeType });

    const formData = new FormData();
    formData.append('file', blob, filename);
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
