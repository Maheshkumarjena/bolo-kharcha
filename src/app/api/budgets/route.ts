export const dynamic = 'force-dynamic';

import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getTodayIST } from '@/lib/dates';
import { format, startOfMonth, endOfMonth } from 'date-fns';

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const today = getTodayIST();
  const defaultMonth = today.substring(0, 7) + '-01';
  const month = searchParams.get('month') ? `${searchParams.get('month')}-01` : defaultMonth;

  // 1. Fetch budgets for the month
  const { data: budgetsData, error: bError } = await (supabase.from('budgets') as any)
    .select(`
      *,
      category:categories!category_id(id, name, slug, icon, color)
    `)
    .eq('user_id', user.id)
    .eq('month', month);

  if (bError) {
    console.error('[Budgets GET Error]:', bError);
    return NextResponse.json({ error: { code: 'DB_ERROR', message: bError.message } }, { status: 500 });
  }

  // 2. Fetch spending in the month date range
  const monthStart = month;
  const monthEnd = format(endOfMonth(new Date(month + 'T00:00:00')), 'yyyy-MM-dd');

  const { data: txData, error: txError } = await (supabase.from('transactions') as any)
    .select('amount, category_id, type')
    .eq('user_id', user.id)
    .eq('type', 'expense')
    .is('deleted_at', null)
    .gte('occurred_on', monthStart)
    .lte('occurred_on', monthEnd);

  if (txError) {
    console.error('[Budgets Spending Query Error]:', txError);
    return NextResponse.json({ error: { code: 'DB_ERROR', message: txError.message } }, { status: 500 });
  }

  // Aggregate spending by category
  const spendingMap = new Map<string, number>();
  let overallSpending = 0;

  (txData || []).forEach((t: any) => {
    const amt = Number(t.amount);
    overallSpending += amt;
    if (t.category_id) {
      spendingMap.set(t.category_id, (spendingMap.get(t.category_id) || 0) + amt);
    }
  });

  const budgetsList = (budgetsData || []).map((b: any) => {
    const spent = b.category_id ? (spendingMap.get(b.category_id) || 0) : overallSpending;
    const budgetAmount = Number(b.amount);
    const progress = budgetAmount > 0 ? Math.round((spent / budgetAmount) * 100) : 0;
    const isOverBudget = spent > budgetAmount;

    return {
      ...b,
      spent,
      progress,
      isOverBudget,
      remaining: Math.max(0, budgetAmount - spent),
    };
  });

  return NextResponse.json({
    data: {
      month: month.substring(0, 7),
      budgets: budgetsList,
      overallSpending,
    },
  });
}

export async function PUT(request: NextRequest) {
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

  const { month: rawMonth, category_id, amount } = body;
  if (!rawMonth || !amount || Number(amount) <= 0) {
    return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'Month and amount > 0 are required' } }, { status: 400 });
  }

  const month = `${rawMonth}-01`;
  const numericAmount = Number(amount);

  const payload = {
    user_id: user.id,
    category_id: category_id || null,
    month,
    amount: numericAmount,
  };

  const { data, error } = await (supabase.from('budgets') as any)
    .upsert(payload, { onConflict: 'user_id, category_id, month' })
    .select(`
      *,
      category:categories!category_id(id, name, slug, icon, color)
    `)
    .single();

  if (error) {
    console.error('[Budgets PUT Error]:', error);
    return NextResponse.json({ error: { code: 'DB_ERROR', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ data });
}
