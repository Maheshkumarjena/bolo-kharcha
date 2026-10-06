import { format, endOfMonth, startOfMonth } from 'date-fns';
import { HomeClient } from './HomeClient';
import { createClient } from '@/lib/supabase/server';
import { getTodayIST } from '@/lib/dates';

async function getHomeData() {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;

  if (!user) {
    return {
      recentTransactions: [],
      todayTotal: 0,
      monthTotal: 0,
    };
  }

  const today = getTodayIST();
  const monthStart = format(startOfMonth(new Date(`${today}T00:00:00`)), 'yyyy-MM-dd');
  const monthEnd = format(endOfMonth(new Date(`${today}T00:00:00`)), 'yyyy-MM-dd');

  const recentPromise = (supabase.from('transactions') as any)
    .select(`
      *,
      category:categories!category_id(id, name, slug, icon, color),
      subcategory:categories!subcategory_id(id, name, slug, icon, color)
    `)
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .order('occurred_on', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(5);

  const summaryPromise = (supabase as any).rpc('get_transaction_summary', {
    p_from: monthStart,
    p_to: monthEnd,
  });

  const [recentResult, summaryResult] = await Promise.all([recentPromise, summaryPromise]);
  const recentTransactions = recentResult.data || [];

  if (summaryResult.data) {
    const todayRow = summaryResult.data.byDay?.find((day: any) => day.date === today);
    return {
      recentTransactions,
      todayTotal: Number(todayRow?.expense || 0),
      monthTotal: Number(summaryResult.data.totalExpense || 0),
    };
  }

  const fallbackSummary = await (supabase.from('transactions') as any)
    .select('amount, type, occurred_on')
    .eq('user_id', user.id)
    .eq('type', 'expense')
    .is('deleted_at', null)
    .gte('occurred_on', monthStart)
    .lte('occurred_on', monthEnd);

  const monthRows = fallbackSummary.data || [];
  return {
    recentTransactions,
    todayTotal: monthRows.reduce((sum: number, tx: any) => tx.occurred_on === today ? sum + Number(tx.amount) : sum, 0),
    monthTotal: monthRows.reduce((sum: number, tx: any) => sum + Number(tx.amount), 0),
  };
}

export default async function HomePage() {
  const { recentTransactions, todayTotal, monthTotal } = await getHomeData();

  return (
    <HomeClient
      initialRecentTransactions={recentTransactions}
      initialTodayTotal={todayTotal}
      initialMonthTotal={monthTotal}
    />
  );
}
