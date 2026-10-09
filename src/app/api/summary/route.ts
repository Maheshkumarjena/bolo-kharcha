export const dynamic = 'force-dynamic';

import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getTodayIST } from '@/lib/dates';
import { format, startOfMonth, endOfMonth } from 'date-fns';

async function getSummaryWithRowFallback(supabase: any, userId: string, from: string, to: string) {
  const { data: transactions, error } = await supabase
    .from('transactions')
    .select(`
      amount,
      type,
      occurred_on,
      category:categories!category_id(name, slug, color)
    `)
    .eq('user_id', userId)
    .is('deleted_at', null)
    .gte('occurred_on', from)
    .lte('occurred_on', to)
    .order('occurred_on', { ascending: true });

  if (error) {
    throw error;
  }

  const txs = transactions || [];

  let totalExpense = 0;
  let totalIncome = 0;
  const categoryMap = new Map<string, { name: string; slug: string; color: string; amount: number }>();
  const dayMap = new Map<string, { date: string; expense: number; income: number }>();

  txs.forEach((t: any) => {
    const amt = Number(t.amount);
    const dateStr = t.occurred_on;

    if (!dayMap.has(dateStr)) {
      dayMap.set(dateStr, { date: dateStr, expense: 0, income: 0 });
    }
    const dayObj = dayMap.get(dateStr)!;

    if (t.type === 'income') {
      totalIncome += amt;
      dayObj.income += amt;
    } else {
      totalExpense += amt;
      dayObj.expense += amt;

      const catName = t.category?.name || 'Other';
      const catSlug = t.category?.slug || 'other-expense';
      const catColor = t.category?.color || '#94a3b8';

      if (!categoryMap.has(catSlug)) {
        categoryMap.set(catSlug, { name: catName, slug: catSlug, color: catColor, amount: 0 });
      }
      categoryMap.get(catSlug)!.amount += amt;
    }
  });

  const byCategory = Array.from(categoryMap.values())
    .map((c) => ({
      ...c,
      percentage: totalExpense > 0 ? Math.round((c.amount / totalExpense) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const byDay = Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));

  return {
    range: { from, to },
    totalExpense,
    totalIncome,
    netBalance: totalIncome - totalExpense,
    byCategory,
    byDay,
    topCategory: byCategory[0] || null,
  };
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const today = getTodayIST();
  const defaultFrom = format(startOfMonth(new Date(today + 'T00:00:00')), 'yyyy-MM-dd');
  const defaultTo = format(endOfMonth(new Date(today + 'T00:00:00')), 'yyyy-MM-dd');

  const from = searchParams.get('from') || defaultFrom;
  const to = searchParams.get('to') || defaultTo;

  const { data: rpcSummary, error: rpcError } = await (supabase as any).rpc('get_transaction_summary', {
    p_from: from,
    p_to: to,
  });

  let summary = rpcSummary;
  if (rpcError) {
    const canFallback = rpcError.message?.includes('get_transaction_summary') || rpcError.message?.includes('schema cache');
    if (!canFallback) {
      console.error('[Summary API Error]:', rpcError);
      return NextResponse.json({ error: { code: 'DB_ERROR', message: rpcError.message } }, { status: 500 });
    }

    try {
      summary = await getSummaryWithRowFallback(supabase, user.id, from, to);
    } catch (fallbackError: any) {
      console.error('[Summary API Fallback Error]:', fallbackError);
      return NextResponse.json({ error: { code: 'DB_ERROR', message: fallbackError.message } }, { status: 500 });
    }
  }

  return NextResponse.json({
    data: summary,
  });
}
