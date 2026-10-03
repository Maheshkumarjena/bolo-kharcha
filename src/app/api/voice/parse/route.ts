import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getLlm } from '@/lib/ai/providers';
import { postProcessParsedResult } from '@/lib/ai/postprocess';
import { getTodayIST, getWeekdayIST } from '@/lib/dates';
import type { Database } from '@/types/database';

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, { status: 401 });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'Invalid JSON payload' } }, { status: 400 });
  }

  const transcript = (body.transcript || '').trim();
  if (!transcript) {
    return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'Transcript is required' } }, { status: 400 });
  }

  // 1. Fetch user categories
  const { data: catData, error: catError } = await (supabase.from('categories') as any)
    .select('*')
    .eq('user_id', user.id);

  if (catError) {
    if (catError.message?.includes('schema cache') || catError.message?.includes('does not exist')) {
      return NextResponse.json({
        error: {
          code: 'MIGRATION_REQUIRED',
          message: 'Supabase database tables are missing. Please run the SQL script in `supabase/migrations/20261003000000_init_schema.sql` inside your Supabase Dashboard -> SQL Editor.',
        },
      }, { status: 500 });
    }
    return NextResponse.json({ error: { code: 'DB_ERROR', message: catError.message } }, { status: 500 });
  }

  const categories = (catData || []) as Database['public']['Tables']['categories']['Row'][];

  // 2. Format categories for system prompt
  const parentCategories = categories.filter((c) => !c.parent_id);
  const formattedCategoryLines = parentCategories.map((parent) => {
    const subs = categories.filter((c) => c.parent_id === parent.id);
    const subStr = subs.length > 0 ? ` [subcategories: ${subs.map((s) => `${s.slug} (${s.name})`).join(', ')}]` : '';
    const kwStr = parent.keywords?.length > 0 ? ` [keywords: ${parent.keywords.join(', ')}]` : '';
    return `- ${parent.slug}: ${parent.name}${subStr}${kwStr}`;
  }).join('\n');

  const todayIST = getTodayIST();
  const weekdayIST = getWeekdayIST();

  const llm = getLlm();
  let rawParsed: any;
  let parseMs = 0;
  let status: 'ok' | 'invalid_output' | 'error' | 'needs_clarification' = 'ok';

  try {
    const result = await llm.parseExpenses({
      transcript,
      categoriesFormatted: formattedCategoryLines,
      allowedCategories: categories,
      todayIST,
      weekdayIST,
    });
    rawParsed = result.parsed;
    parseMs = result.ms;

    if (rawParsed.needs_clarification && rawParsed.items.length === 0) {
      status = 'needs_clarification';
    }
  } catch (err: any) {
    console.error('LLM Parsing error:', err);
    status = 'error';
    rawParsed = { items: [], needs_clarification: 'Nahi samajh aaya, dubara boliye ya edit kijiye.' };
  }

  // 3. Apply post-processor
  const processed = postProcessParsedResult(rawParsed, categories, todayIST);

  // Map slugs to category_id & subcategory_id in DB
  const mappedItems = processed.items.map((item) => {
    let category_id: string | null = null;
    let subcategory_id: string | null = null;

    if (item.subcategory_slug) {
      const subObj = categories.find((c) => c.slug === item.subcategory_slug);
      if (subObj) {
        subcategory_id = subObj.id;
        if (subObj.parent_id) {
          category_id = subObj.parent_id;
        }
      }
    }

    if (!category_id && item.category_slug) {
      const catObj = categories.find((c) => c.slug === item.category_slug);
      if (catObj) {
        category_id = catObj.id;
      }
    }

    return {
      ...item,
      category_id,
      subcategory_id,
    };
  });

  // 4. Log to voice_logs table
  let voiceLogId: string | null = null;
  const { data: logRow } = await (supabase.from('voice_logs') as any)
    .insert({
      user_id: user.id,
      transcript,
      parsed: processed,
      stt_provider: body.stt_provider || 'groq',
      llm_provider: llm.name,
      llm_model: llm.model,
      llm_ms: parseMs,
      status,
    })
    .select('id')
    .single();

  if (logRow) {
    voiceLogId = logRow.id;
  }

  return NextResponse.json({
    data: {
      transcript,
      items: mappedItems,
      needs_clarification: processed.needs_clarification,
      voice_log_id: voiceLogId,
    },
  });
}
