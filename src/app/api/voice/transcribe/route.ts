import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getStt } from '@/lib/ai/providers';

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

    // Limit audio file size to 5 MB
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Audio size must be under 5MB' } }, { status: 413 });
    }

    const stt = getStt();
    const result = await stt.transcribe(file, {
      languageHint: 'hi',
      prompt: 'Hinglish expense log. Words: chai, breakfast, auto, rickshaw, sabzi, recharge, UPI, rupees, sau, hazaar, kal, aaj.',
    });

    return NextResponse.json({
      data: {
        transcript: result.text,
        ms: result.ms,
        provider: stt.name,
      },
    });
  } catch (err: any) {
    console.error('Transcription error:', err);
    return NextResponse.json(
      { error: { code: 'TRANSCRIPTION_ERROR', message: err.message || 'Failed to transcribe audio' } },
      { status: 500 }
    );
  }
}
