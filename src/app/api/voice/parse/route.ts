export const dynamic = 'force-dynamic';

import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getLlm } from '@/lib/ai/providers';
import { postProcessParsedResult } from '@/lib/ai/postprocess';
import { hasExpenseIntent } from '@/lib/ai/expense-intent';
import { getTodayIST, getWeekdayIST } from '@/lib/dates';
import { DEFAULT_CATEGORIES } from '@/lib/categories-default';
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

  if (!hasExpenseIntent(transcript)) {
    const parsed = { items: [], needs_clarification: null };
    let voiceLogId: string | null = null;

    const { data: logRow } = await (supabase.from('voice_logs') as any)
      .insert({
        user_id: user.id,
        transcript,
        parsed,
        stt_provider: body.stt_provider || 'groq',
        llm_provider: 'none',
        llm_model: 'expense-intent-filter',
        llm_ms: 0,
        status: 'ok',
      })
      .select('id')
      .single();

    if (logRow) {
      voiceLogId = logRow.id;
    }

    return NextResponse.json({
      data: {
        transcript,
        items: [],
        needs_clarification: null,
        discarded: true,
        voice_log_id: voiceLogId,
      },
    });
  }

  // 1. Fetch user categories & profile preferences
  const [{ data: catData, error: catError }, { data: profileData }] = await Promise.all([
    (supabase.from('categories') as any).select('*').eq('user_id', user.id),
    (supabase.from('profiles') as any).select('default_payment_method').eq('id', user.id).maybeSingle(),
  ]);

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

  const userCategories = (catData || []) as Database['public']['Tables']['categories']['Row'][];
  const categories = userCategories.length > 0 ? userCategories : (DEFAULT_CATEGORIES as any[]);

  // 2. Format categories for system prompt
  const categoriesByParent = new Map<string, typeof categories>();
  const categoriesBySlug = new Map<string, any>();
  const categoriesById = new Map<string, any>();
  for (const category of categories) {
    categoriesBySlug.set(category.slug, category);
    categoriesById.set(category.id, category);
    if (category.parent_id) {
      const children = categoriesByParent.get(category.parent_id) || [];
      children.push(category);
      categoriesByParent.set(category.parent_id, children);
    }
  }

  const parentCategories = categories.filter((c) => !c.parent_id);
  const formattedCategoryLines = parentCategories.map((parent) => {
    const subs = categoriesByParent.get(parent.id) || [];
    const subStr = subs.length > 0 ? ` [subcategories: ${subs.map((s) => `${s.slug} (${s.name})`).join(', ')}]` : '';
    const kwStr = parent.keywords?.length > 0 ? ` [keywords: ${parent.keywords.join(', ')}]` : '';
    return `- ${parent.slug}: ${parent.name}${subStr}${kwStr}`;
  }).join('\n');

  const todayIST = getTodayIST();
  const weekdayIST = getWeekdayIST();

  const primaryLlm = getLlm();
  let activeLlm = primaryLlm;
  let rawParsed: any;
  let parseMs = 0;
  let status: 'ok' | 'invalid_output' | 'error' | 'needs_clarification' = 'ok';

  try {
    const result = await activeLlm.parseExpenses({
      transcript,
      categoriesFormatted: formattedCategoryLines,
      allowedCategories: categories,
      todayIST,
      weekdayIST,
    });
    rawParsed = result.parsed;
    parseMs = result.ms;
  } catch (primaryErr: any) {
    console.warn(`Primary LLM provider (${activeLlm.name}) failed:`, primaryErr?.message);

    // Attempt fallback to OpenAI or Groq
    let fallbackLlm: any = null;
    if (activeLlm.name !== 'openai' && process.env.OPENAI_API_KEY) {
      const { OpenAiLlmProvider } = await import('@/lib/ai/providers/openai-llm');
      fallbackLlm = new OpenAiLlmProvider();
    } else if (activeLlm.name !== 'groq' && process.env.GROQ_API_KEY) {
      const { GroqLlmProvider } = await import('@/lib/ai/providers/groq-llm');
      fallbackLlm = new GroqLlmProvider();
    }

    if (fallbackLlm) {
      try {
        console.warn(`Attempting fallback LLM provider (${fallbackLlm.name})...`);
        const fbResult = await fallbackLlm.parseExpenses({
          transcript,
          categoriesFormatted: formattedCategoryLines,
          allowedCategories: categories,
          todayIST,
          weekdayIST,
        });
        rawParsed = fbResult.parsed;
        parseMs = fbResult.ms;
        activeLlm = fallbackLlm;
      } catch (fallbackErr: any) {
        console.error('Fallback LLM parsing error:', fallbackErr);
        status = 'error';
        rawParsed = { items: [], needs_clarification: 'Nahi samajh aaya, dubara boliye ya edit kijiye.' };
      }
    } else {
      status = 'error';
      rawParsed = { items: [], needs_clarification: 'Nahi samajh aaya, dubara boliye ya edit kijiye.' };
    }
  }

  if (rawParsed?.needs_clarification && rawParsed?.items?.length === 0) {
    status = 'needs_clarification';
  }

  // 3. Apply post-processor
  const defaultPaymentMethod = profileData?.default_payment_method || 'upi';
  const processed = postProcessParsedResult(rawParsed, categories, todayIST, defaultPaymentMethod);

  // Map slugs to category_id & subcategory_id in DB
  const mappedItems = processed.items.map((item) => {
    let category_id: string | null = null;
    let subcategory_id: string | null = null;
    let category_slug = item.category_slug;
    let subcategory_slug = item.subcategory_slug || null;

    // 1. Check if subcategory_slug is specified
    if (subcategory_slug) {
      const subObj = categoriesBySlug.get(subcategory_slug);
      if (subObj) {
        subcategory_id = subObj.id;
        if (subObj.parent_id) {
          category_id = subObj.parent_id;
          const parentObj = categoriesById.get(subObj.parent_id);
          if (parentObj) category_slug = parentObj.slug;
        }
      }
    }

    // 2. Check if category_slug itself is actually a subcategory or parent
    if (category_slug) {
      const catObj = categoriesBySlug.get(category_slug);
      if (catObj) {
        if (catObj.parent_id) {
          // It's a subcategory passed into category_slug
          subcategory_id = catObj.id;
          subcategory_slug = catObj.slug;
          category_id = catObj.parent_id;
          const parentObj = categoriesById.get(catObj.parent_id);
          if (parentObj) category_slug = parentObj.slug;
        } else {
          // It's a top-level parent category
          category_id = catObj.id;
        }
      }
    }

    return {
      ...item,
      category_id,
      subcategory_id,
      category_slug,
      subcategory_slug,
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
      llm_provider: activeLlm.name,
      llm_model: activeLlm.model,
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
