export const dynamic = 'force-dynamic';

import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getStt } from '@/lib/ai/providers';
import { OpenAiSttProvider } from '@/lib/ai/providers/openai-stt';
import { GeminiSttProvider } from '@/lib/ai/providers/gemini-stt';
import { getClientIp, hashGuestKey } from '@/lib/request-identity';
import { checkRateLimit } from '@/lib/rate-limit';

const MAX_AUDIO_BYTES = 1.5 * 1024 * 1024;
const MAX_RECORDING_SECONDS = 10;
const AUTHENTICATED_DAILY_VOICE_LIMIT = 6;
const GUEST_WEEKLY_VOICE_LIMIT = 6;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

type VoiceQuota = {
  allowed: boolean;
  remaining: number;
  limit: number;
  scope: 'authenticated_daily' | 'guest_weekly';
  reset_at: string;
  fallback?: boolean;
};

function isMissingVoiceQuotaFunction(error: any) {
  const text = `${error?.code || ''} ${error?.message || ''} ${error?.details || ''}`;
  return text.includes('PGRST202') && text.includes('check_and_record_voice_usage');
}

function getFallbackVoiceQuota(identifier: string, maxRequests: number, windowMs: number, scope: VoiceQuota['scope']): VoiceQuota {
  const quota = checkRateLimit(identifier, maxRequests, windowMs);
  return {
    allowed: quota.success,
    remaining: quota.remaining,
    limit: maxRequests,
    scope,
    reset_at: new Date(Date.now() + quota.resetMs).toISOString(),
    fallback: true,
  };
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  try {
    const formData = await request.formData();
    const file = formData.get('file') as Blob | null;
    const durationSeconds = Number(formData.get('duration_seconds') || 0);

    if (!file) {
      return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'Audio file is required' } }, { status: 400 });
    }

    if (durationSeconds > MAX_RECORDING_SECONDS + 0.75) {
      return NextResponse.json(
        {
          error: {
            code: 'RECORDING_TOO_LONG',
            message: `Voice recordings are limited to ${MAX_RECORDING_SECONDS} seconds.`,
          },
        },
        { status: 413 }
      );
    }

    if (file.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        {
          error: {
            code: 'PAYLOAD_TOO_LARGE',
            message: `Audio size must be under ${Math.round(MAX_AUDIO_BYTES / 1024 / 1024)}MB.`,
          },
        },
        { status: 413 }
      );
    }

    const guestKey = user
      ? null
      : await hashGuestKey(`${getClientIp(request)}:${request.headers.get('user-agent') || 'unknown'}`);

    const { data, error: quotaError } = await (supabase as any).rpc('check_and_record_voice_usage', {
      p_guest_key: guestKey,
      p_authenticated_daily_limit: AUTHENTICATED_DAILY_VOICE_LIMIT,
      p_guest_weekly_limit: GUEST_WEEKLY_VOICE_LIMIT,
    });
    let quotaData = data as VoiceQuota | null;

    if (quotaError) {
      if (isMissingVoiceQuotaFunction(quotaError)) {
        console.warn(
          '[Voice Quota Warning]: check_and_record_voice_usage RPC is missing. Using in-memory fallback quota until Supabase migrations are applied.'
        );
        quotaData = user
          ? getFallbackVoiceQuota(`voice:user:${user.id}`, AUTHENTICATED_DAILY_VOICE_LIMIT, DAY_MS, 'authenticated_daily')
          : getFallbackVoiceQuota(`voice:guest:${guestKey}`, GUEST_WEEKLY_VOICE_LIMIT, WEEK_MS, 'guest_weekly');
      } else {
        console.error('[Voice Quota Error]:', quotaError);
        return NextResponse.json(
          {
            error: {
              code: 'QUOTA_CHECK_FAILED',
              message: 'Voice quota could not be checked. Please ensure the latest Supabase migrations are applied.',
            },
          },
          { status: 500 }
        );
      }
    }

    if (!quotaData?.allowed) {
      return NextResponse.json(
        {
          error: {
            code: 'VOICE_LIMIT_REACHED',
            message: user
              ? 'Daily voice limit reached. You can use 6 voice inputs per day.'
              : 'Guest voice limit reached. You can use 6 voice inputs per week.',
            details: quotaData,
          },
        },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': String(quotaData?.limit || (user ? AUTHENTICATED_DAILY_VOICE_LIMIT : GUEST_WEEKLY_VOICE_LIMIT)),
            'X-RateLimit-Remaining': '0',
            ...(quotaData?.reset_at ? { 'X-RateLimit-Reset': String(quotaData.reset_at) } : {}),
          },
        }
      );
    }

    const stt = getStt();
    let result: { text: string; ms: number } = { text: '', ms: 0 };
    let usedProvider = stt.name;
    const promptText = 'Hinglish expense tracker audio. Transcribe numbers as digits (40, 15, 100, 50, 20) or Roman Hinglish (chalis, pandra, chai, breakfast, auto, rickshaw, sabzi, recharge, UPI, rupees, ₹). Example: 40 ka breakfast aur 15 ka chai.';

    try {
      result = await stt.transcribe(file, { prompt: promptText });
    } catch (primaryErr: any) {
      console.warn(`Primary STT provider (${stt.name}) failed:`, primaryErr?.message);
      
      let fallbackSuccess = false;

      // Try Gemini fallback if available
      if (process.env.GEMINI_API_KEY && stt.name !== 'gemini') {
        try {
          console.warn('Attempting Gemini STT fallback...');
          const fallback = new GeminiSttProvider();
          result = await fallback.transcribe(file, { prompt: promptText });
          usedProvider = 'gemini';
          fallbackSuccess = true;
        } catch (geminiErr: any) {
          console.warn('Gemini STT fallback failed:', geminiErr?.message);
        }
      }

      // Try OpenAI fallback if Gemini wasn't used/available or failed
      if (!fallbackSuccess && process.env.OPENAI_API_KEY && stt.name !== 'openai') {
        try {
          console.warn('Attempting OpenAI STT fallback...');
          const fallback = new OpenAiSttProvider();
          result = await fallback.transcribe(file, { prompt: promptText });
          usedProvider = 'openai';
          fallbackSuccess = true;
        } catch (openaiErr: any) {
          console.error('OpenAI STT fallback failed:', openaiErr?.message);
        }
      }

      if (!fallbackSuccess) {
        throw primaryErr;
      }
    }

    return NextResponse.json({
      data: {
        transcript: result.text,
        ms: result.ms,
        provider: usedProvider,
        quota: quotaData,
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
