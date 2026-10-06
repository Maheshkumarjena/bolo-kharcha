import { format, endOfMonth, startOfMonth } from 'date-fns';
import { DashboardClient } from './DashboardClient';
import { createClient } from '@/lib/supabase/server';
import { getTodayIST } from '@/lib/dates';

async function getInitialSummary() {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;

  if (!user) return null;

  const today = getTodayIST();
  const from = format(startOfMonth(new Date(`${today}T00:00:00`)), 'yyyy-MM-dd');
  const to = format(endOfMonth(new Date(`${today}T00:00:00`)), 'yyyy-MM-dd');

  const { data } = await (supabase as any).rpc('get_transaction_summary', {
    p_from: from,
    p_to: to,
  });

  return data || null;
}

export default async function DashboardPage() {
  const initialSummary = await getInitialSummary();

  return <DashboardClient initialSummary={initialSummary} />;
}
