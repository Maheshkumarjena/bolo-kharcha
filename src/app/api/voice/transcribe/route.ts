import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getStt } from '@/lib/ai/providers';
import { OpenAiSttProvider } from '@/lib/ai/providers/openai-stt';

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') as Blob | null;

    if (!file) {
      return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'Audio file is required' } }, { status: 400 });
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Audio size must be under 5MB' } }, { status: 413 });
    }

    const stt = getStt();
    let result: { text: string; ms: number };
    let usedProvider = stt.name;

    try {
      result = await stt.transcribe(file, {
        prompt: 'Hinglish expense tracker audio. Transcribe numbers as digits (40, 15, 100, 50, 20) or Roman Hinglish (chalis, pandra, chai, breakfast, auto, rickshaw, sabzi, recharge, UPI, rupees, ₹). Example: 40 ka breakfast aur 15 ka chai.',
      });
    } catch (primaryErr: any) {
      console.warn(`Primary STT provider (${stt.name}) failed:`, primaryErr?.message);
      
      if (process.env.OPENAI_API_KEY && stt.name !== 'openai') {
        try {
          console.warn('Attempting OpenAI (gpt-4o-mini-transcribe) STT fallback...');
          const fallback = new OpenAiSttProvider();
          result = await fallback.transcribe(file, {
            prompt: 'Hinglish expense tracker audio. Transcribe numbers as digits (40, 15, 100, 50, 20) or Roman Hinglish (chalis, pandra, chai, breakfast, auto, rickshaw, sabzi, recharge, UPI, rupees, ₹). Example: 40 ka breakfast aur 15 ka chai.',
          });
          usedProvider = 'openai';
        } catch (fallbackErr: any) {
          console.error('OpenAI STT fallback failed:', fallbackErr?.message);
          throw primaryErr;
        }
      } else {
        throw primaryErr;
      }
    }

    return NextResponse.json({
      data: {
        transcript: result.text,
        ms: result.ms,
        provider: usedProvider,
      },
    });
  } catch (err: any) {
    console.error('Transcription route error:', err);
    return NextResponse.json(
      { error: { code: 'TRANSCRIPTION_ERROR', message: err.message || 'Failed to transcribe audio' } },
      { status: 500 }
    );
  }
}
